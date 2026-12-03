#requires -Version 5.1
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$roots = 'D:\Mark-Robot','D:\Mark-Robot-Admin'
$subscriptionPrefix = "MarkRobot.Source.$PID."
$watchers = @()
$dirtySince = $null
$lastChange = $null
$ignored = '[\\/](node_modules|\.gradle|\.venv|__pycache__|build|\.git)[\\/]'
try {
    foreach ($root in $roots) {
        $watch = [IO.FileSystemWatcher]::new($root)
        $watch.IncludeSubdirectories = $true
        $watch.NotifyFilter = [IO.NotifyFilters]'FileName, DirectoryName, LastWrite, Size'
        foreach ($type in 'Changed','Created','Deleted','Renamed','Error') {
            $id = "$subscriptionPrefix$($watchers.Count).$type"
            [void](Register-ObjectEvent $watch $type -SourceIdentifier $id)
        }
        $watch.EnableRaisingEvents = $true
        $watchers += $watch
    }
    while ($true) {
        [void](Wait-Event -Timeout 10)
        foreach ($event in @(Get-Event | Where-Object SourceIdentifier -Like "$subscriptionPrefix*")) {
            if ($event.SourceEventArgs.FullPath -notmatch $ignored -or $event.SourceIdentifier.EndsWith('.Error')) {
                $lastChange = [DateTime]::UtcNow
                if (!$dirtySince) { $dirtySince = $lastChange }
            }
            Remove-Event -EventIdentifier $event.EventIdentifier
        }
        if ($dirtySince -and (([DateTime]::UtcNow - $lastChange).TotalSeconds -ge 8 -or ([DateTime]::UtcNow - $dirtySince).TotalMinutes -ge 3)) {
            try {
                & "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe" -ExecutionPolicy RemoteSigned -NoProfile -File (Join-Path $PSScriptRoot 'Sync-MarkProjects.ps1') *> $null
                if ($LASTEXITCODE) {throw "Sync exited $LASTEXITCODE"}
                $dirtySince = $null
            } catch {
                $_.Exception.Message | Set-Content 'D:\Mark-Robot-Backup\project-sync-error.log'
                Start-Sleep -Seconds 30
            }
        }
    }
} finally {
    Get-EventSubscriber | Where-Object SourceIdentifier -Like "$subscriptionPrefix*" | Unregister-Event
    foreach ($watch in $watchers) { $watch.Dispose() }
}
