#requires -Version 5.1
[CmdletBinding()]
param([switch]$Fetch)
$ErrorActionPreference = 'Stop'
$main = 'D:\Mark-Robot'
$admin = 'D:\Mark-Robot-Admin'
$backup = 'D:\Mark-Robot-Backup'
foreach ($path in $main,$admin,$backup) {
    if (!(Test-Path -LiteralPath $path -PathType Container)) { throw "Missing project directory: $path" }
}
$mutex = [Threading.Mutex]::new($false, 'Local\MarkRobotProjectSync')
if (!$mutex.WaitOne(0)) { throw 'A Mark Robot project sync is already running.' }
try {
    if ($Fetch) {
        git -C $main fetch origin main
        if ($LASTEXITCODE) { throw 'Could not refresh origin/main.' }
        $branch = git -C $main branch --show-current
        if ($branch -ne 'main') { throw "Current project branch is $branch. Preserve its work and reconcile manually." }
        $counts = (git -C $main rev-list --left-right --count HEAD...origin/main) -split '\s+'
        if ([int]$counts[1] -gt 0) {
            git -C $main merge --ff-only origin/main
            if ($LASTEXITCODE) { throw 'Merge the overlapping local work before retrying.' }
        }
    }
    foreach ($item in @(@('android-updates',$main,'WOW-Full'),@('wow-management-updates',$main,'WOW-Management'),@('android-admin-updates',$admin,'Mark-Robot-Admin'),@('wow-chat-updates',$main,'WOW-CHAT'))) {
        $feed = Join-Path $main $item[0]
        $meta = Get-Content -LiteralPath (Join-Path $feed 'current.json') -Raw | ConvertFrom-Json
        $prefix = if ($item[0] -eq 'wow-chat-updates') { 'wow-chat' } elseif ($item[0] -eq 'wow-management-updates') { 'wow-management' } else { 'mark-robot' }
        $apk = Join-Path $feed "releases/$prefix-$($meta.versionCode).apk"
        if ((Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash -ne $meta.sha256) { throw "APK checksum mismatch for $($item[2])." }
        $name = "$($item[2])-$($meta.versionName).apk"
        foreach ($dir in @((Join-Path $item[1] 'releases'),(Join-Path $backup 'APK'))) {
            [void][IO.Directory]::CreateDirectory($dir)
            $out = Join-Path $dir $name
            if ((Test-Path -LiteralPath $out) -and (Get-FileHash -LiteralPath $out).Hash -ne $meta.sha256) { throw "Existing package has a different signature hash: $out" }
            if (!(Test-Path -LiteralPath $out)) { Copy-Item -LiteralPath $apk -Destination $out }
        }
    }
    foreach ($source in $main,$admin) {
        $dest = Join-Path (Join-Path $backup 'Projects') (Split-Path $source -Leaf)
        & robocopy $source $dest /E /XJ /COPY:DAT /DCOPY:DAT /R:2 /W:1 /MT:8 /NFL /NDL /NP /NJH
        if ($LASTEXITCODE -ge 8) { throw "Source backup failed for $source (robocopy $LASTEXITCODE)." }
    }
    $gitDir = Join-Path $main '.git'
    $commit = (Get-Content -LiteralPath (Join-Path $gitDir 'HEAD') -Raw).Trim()
    if ($commit.StartsWith('ref: ')) {
        $ref = $commit.Substring(5)
        $refPath = Join-Path $gitDir $ref
        if (Test-Path -LiteralPath $refPath) {
            $commit = (Get-Content -LiteralPath $refPath -Raw).Trim()
        } else {
            $line = Get-Content -LiteralPath (Join-Path $gitDir 'packed-refs') | Where-Object { $_.EndsWith(" $ref") } | Select-Object -First 1
            if (!$line) { throw "Could not resolve $ref" }
            $commit = ($line -split ' ')[0]
        }
    }
    $stamp = [ordered]@{checkedUtc=[DateTime]::UtcNow.ToString('o');mainCommit=$commit;mainPath=$main;adminPath=$admin}
    $stamp | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $backup 'project-sync.json') -Encoding utf8
} finally {
    $mutex.ReleaseMutex()
    $mutex.Dispose()
}
exit 0
