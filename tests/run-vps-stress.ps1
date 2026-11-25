[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[a-zA-Z0-9][a-zA-Z0-9_.@:-]*$')]
    [string] $SshTarget,

    [Parameter(Mandatory = $true)]
    [ValidatePattern('^/[a-zA-Z0-9_./ -]+$')]
    [string] $RemotePath,

    [ValidateRange(1, 65535)]
    [int] $SshPort = 22,

    [ValidateRange(1024, 65535)]
    [int] $LocalPort = 18080,

    [ValidateRange(1, 100)]
    [int] $PeakUsers = 10,

    [ValidateRange(1, 100)]
    [int] $BurstUsers = 10,

    [switch] $RunTests
)

$ErrorActionPreference = 'Stop'
$ssh = (Get-Command ssh -CommandType Application | Select-Object -First 1).Source
$k6 = $null
if ($RunTests) {
    $k6 = (Get-Command k6 -CommandType Application | Select-Object -First 1).Source
}
$runId = 'eventhub-stress-' + [guid]::NewGuid().ToString('N')
$results = Join-Path $PSScriptRoot "../storage/app/private/$runId"
$null = New-Item -ItemType Directory -Path $results
$results = (Resolve-Path -LiteralPath $results).Path
$remoteScript = $RemotePath.TrimEnd('/') + '/tests/stress-vps.sh'
$remoteCommand = "bash '$remoteScript' run $runId"
$start = New-Object System.Diagnostics.ProcessStartInfo
$start.FileName = $ssh
$start.Arguments = "-T -p $SshPort -o BatchMode=yes -o ExitOnForwardFailure=yes -o ServerAliveInterval=15 -o ServerAliveCountMax=3 -L 127.0.0.1:${LocalPort}:127.0.0.1:18080 $SshTarget `"$remoteCommand`""
$start.UseShellExecute = $false
$start.CreateNoWindow = $true
$start.RedirectStandardInput = $true
$start.RedirectStandardOutput = $true
$start.RedirectStandardError = $true
$remote = New-Object System.Diagnostics.Process
$remote.StartInfo = $start
$eventId = $null
$outputLine = $null
$remoteLog = New-Object System.Collections.Generic.List[string]
$started = $false
$testCompleted = $false

Write-Host "Temporary project $runId"
Write-Host "Results will be saved in $results"
Write-Host "Recovery command on the VPS: bash '$remoteScript' cleanup $runId"

try {
    $previousInputEncoding = [Console]::InputEncoding
    try {
        # Windows PowerShell can otherwise prepend an encoding marker to Bash's control message.
        [Console]::InputEncoding = [System.Text.Encoding]::ASCII
        $started = $remote.Start()
    } finally {
        [Console]::InputEncoding = $previousInputEncoding
    }
    $remoteErrors = $remote.StandardError.ReadToEndAsync()
    $outputLine = $remote.StandardOutput.ReadLineAsync()
    $deadline = [DateTime]::UtcNow.AddMinutes(30)
    while ([DateTime]::UtcNow -lt $deadline) {
        if (-not $outputLine.Wait(1000)) { continue }
        $line = $outputLine.Result
        if ($null -eq $line) { break }
        $remoteLog.Add($line)
        Write-Host $line
        $outputLine = $remote.StandardOutput.ReadLineAsync()
        if ($line -match "^EVENTHUB_STRESS_READY $runId ([1-9][0-9]*)$") {
            $eventId = $Matches[1]
            break
        }
    }
    if (-not $eventId) { throw 'The temporary VPS deployment did not become ready.' }

    if (-not $RunTests) {
        Write-Host 'Setup is ready. The temporary application and database passed their Docker health checks.'
        Write-Host "Open http://127.0.0.1:$LocalPort to inspect the test deployment."
        Write-Host 'Test organization login is testorg@eventhub.test with password password123.'
        Write-Host 'A future run with -RunTests will execute the test suite using a fresh temporary deployment.'
        $null = Read-Host 'Press Enter when you have finished inspecting the setup to remove the temporary deployment'
        return
    }

    foreach ($mode in @('smoke', 'stress', 'spike')) {
        $summary = Join-Path $results "$mode.json"
        $report = Join-Path $results "$mode.html"
        $dashboardSettings = @{
            K6_WEB_DASHBOARD = 'true'
            K6_WEB_DASHBOARD_EXPORT = $report
            K6_WEB_DASHBOARD_PORT = '-1'
            K6_WEB_DASHBOARD_OPEN = 'false'
            K6_WEB_DASHBOARD_PERIOD = '1s'
        }
        $previousDashboardSettings = @{}
        foreach ($name in $dashboardSettings.Keys) {
            $previousDashboardSettings[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
            [Environment]::SetEnvironmentVariable($name, $dashboardSettings[$name], 'Process')
        }
        try {
            $minimumIterationDuration = if ($mode -eq 'smoke') { '5s' } else { '0s' }
            & $k6 run --min-iteration-duration $minimumIterationDuration --summary-export $summary -e "BASE_URL=http://127.0.0.1:$LocalPort" -e "EVENT_ID=$eventId" -e "MODE=$mode" -e "PEAK_VUS=$PeakUsers" -e "BURST_USERS=$BurstUsers" (Join-Path $PSScriptRoot 'eventhub-stress.js')
            if ($LASTEXITCODE -ne 0) { throw "The $mode test failed. See $results." }
            if (-not (Test-Path -LiteralPath $report)) { throw "The $mode visual report was not exported. See $results." }
            Write-Host "Visual report saved in $report"
        } finally {
            foreach ($name in $previousDashboardSettings.Keys) {
                [Environment]::SetEnvironmentVariable($name, $previousDashboardSettings[$name], 'Process')
            }
        }
    }
    $testCompleted = $true
} finally {
    $cleanupConfirmed = $false
    $serverSucceeded = $false
    if ($started) {
        try {
            $finishRequest = [System.Text.Encoding]::ASCII.GetBytes("finish`n")
            $inputStream = $remote.StandardInput.BaseStream
            $inputStream.Write($finishRequest, 0, $finishRequest.Length)
            $inputStream.Close()
        } catch {
            Write-Warning 'The SSH input channel has closed. Check the server log for cleanup confirmation.'
        }
        $cleanupDeadline = [DateTime]::UtcNow.AddMinutes(5)
        while ($outputLine -and [DateTime]::UtcNow -lt $cleanupDeadline) {
            if (-not $outputLine.Wait(1000)) { continue }
            $line = $outputLine.Result
            if ($null -eq $line) { break }
            $remoteLog.Add($line)
            Write-Host $line
            $outputLine = $remote.StandardOutput.ReadLineAsync()
        }
        if (-not $remote.WaitForExit(1000)) {
            $remote.Kill()
        } else {
            $remoteErrors.Result | Set-Content -LiteralPath (Join-Path $results 'server-errors.log')
            $cleanupConfirmed = $remoteLog.Contains("EVENTHUB_STRESS_CLEANED $runId")
            $serverSucceeded = $remote.ExitCode -eq 0
        }
    }
    $remoteLog | Set-Content -LiteralPath (Join-Path $results 'server.log')
    $remote.Dispose()
    if ($started -and -not $cleanupConfirmed) {
        throw "Cleanup could not be confirmed. On the VPS run: bash '$remoteScript' cleanup $runId"
    }
    if ($testCompleted -and -not $serverSucceeded) { throw "The server integrity check failed. See $results." }
}
