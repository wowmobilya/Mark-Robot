param(
    [string]$Engine = "$env:USERPROFILE/Documents/Codex/tools/development-kit/llama-cpp/llama-server.exe",
    [string]$Models = 'E:/WOW Furniture Design Brain/models',
    [string]$Python = "$PSScriptRoot/../../Mark-Designer-Workshop/.venv/Scripts/python.exe",
    [switch]$NoBrowser
)
$ErrorActionPreference = 'Stop'
$enginePath = (Resolve-Path -LiteralPath $Engine).Path
$modelPath = (Resolve-Path -LiteralPath (Join-Path $Models 'Qwen3VL-4B-Instruct-Q4_K_M.gguf')).Path
$projectorPath = (Resolve-Path -LiteralPath (Join-Path $Models 'mmproj-Qwen3VL-4B-Instruct-Q8_0.gguf')).Path
if (!(Test-Path -LiteralPath $Python)) { $Python = "$PSScriptRoot/.venv/Scripts/python.exe" }
$pythonPath = (Resolve-Path -LiteralPath $Python).Path
$workshopScript = (Resolve-Path -LiteralPath "$PSScriptRoot/workshop.py").Path
$engineUrl = 'http://127.0.0.1:18768'
$studioUrl = 'http://127.0.0.1:8768'
function Get-Listener([int]$Port) {
    Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue | Select-Object -First 1
}
function Wait-Ready($Process, [string]$Address, [int]$Seconds) {
    $deadline = [DateTime]::UtcNow.AddSeconds($Seconds)
    do {
        if ($Process.HasExited) { throw "Process exited before startup at $Address" }
        try { return Invoke-RestMethod -Uri $Address -TimeoutSec 2 } catch { Start-Sleep -Milliseconds 300 }
    } while ([DateTime]::UtcNow -lt $deadline)
    throw "Startup timed out at $Address"
}
$engineProcess = $null
$studioProcess = $null
try {
    $listener = Get-Listener 18768
    if ($listener) {
        $ownerProcess = Get-Process -Id $listener.OwningProcess
        if ($listener.LocalAddress -ne '127.0.0.1' -or $ownerProcess.Path -ne $enginePath) {
            throw 'Another service owns port 18768.'
        }
    } else {
        $arguments = @('-m', ('"' + $modelPath + '"'), '--mmproj', ('"' + $projectorPath + '"'),
            '--host','127.0.0.1','--port','18768','--ctx-size','4096','--parallel','1',
            '--threads','4','--threads-batch','4','--image-min-tokens','64','--image-max-tokens','256',
            '--no-webui','--no-agent','--offline')
        $engineProcess = Start-Process -FilePath $enginePath -ArgumentList $arguments -WindowStyle Hidden -PassThru
        $null = Wait-Ready $engineProcess "$engineUrl/health" 90
    }
    $served = Invoke-RestMethod -Uri "$engineUrl/v1/models" -TimeoutSec 3
    if (!($served.data | Where-Object { $_.id -eq $modelPath })) { throw 'The loaded model differs from the selected file.' }
    $studio = Get-Listener 8768
    if ($studio) {
        if ($studio.LocalAddress -ne '127.0.0.1') { throw 'Another service owns port 8768.' }
        $state = Invoke-RestMethod -Uri "$studioUrl/api/local-inference" -TimeoutSec 3
    } else {
        $previousUrl = $env:MARK_DESIGNER_QWEN_URL
        try {
            $env:MARK_DESIGNER_QWEN_URL = $engineUrl
            $studioProcess = Start-Process -FilePath $pythonPath -ArgumentList ('"' + $workshopScript + '"') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru
        } finally { $env:MARK_DESIGNER_QWEN_URL = $previousUrl }
        $state = Wait-Ready $studioProcess "$studioUrl/api/local-inference" 30
    }
    if (!$state.qwen_configured) { throw 'The running workshop needs to be restarted with its local Qwen endpoint configured.' }
    $projectUrl = "$studioUrl/#sofaProject"
    Write-Output $projectUrl
    if (!$NoBrowser) { Start-Process $projectUrl }
} catch {
    foreach ($ownedProcess in @($studioProcess, $engineProcess)) {
        if ($ownedProcess -and !$ownedProcess.HasExited) { $ownedProcess.Kill() }
    }
    throw
}
