param([Parameter(Mandatory = $true)][string]$Stage)

$ErrorActionPreference = 'Stop'
$BackendRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$OpsRoot = Join-Path (Split-Path $BackendRoot -Parent) 'rahyar-ops\backend'
$BuildRoot = Join-Path $OpsRoot 'build'
$ActiveBuild = Join-Path $BuildRoot 'active'
$BackupRoot = Join-Path $BuildRoot 'backups'
$LogRoot = Join-Path $OpsRoot 'logs'
$Stage = [IO.Path]::GetFullPath($Stage)
$StageRoot = [IO.Path]::GetFullPath((Join-Path $BuildRoot 'staging'))
$BuildStamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$OutputLog = Join-Path $LogRoot "backend-$BuildStamp.out.log"
$ErrorLog = Join-Path $LogRoot "backend-$BuildStamp.err.log"
$BackupBuild = $null
$InstalledNewBuild = $false

function Get-ReleaseBackupName {
    $zone = [TimeZoneInfo]::FindSystemTimeZoneById('Iran Standard Time')
    $now = [TimeZoneInfo]::ConvertTime((Get-Date), $zone)
    $calendar = [Globalization.PersianCalendar]::new()
    $date = '{0:D4}-{1:D2}-{2:D2}' -f $calendar.GetYear($now), $calendar.GetMonth($now), $calendar.GetDayOfMonth($now)
    $time = '{0:D2}-{1:D2}-{2:D2}' -f $now.Hour, $now.Minute, $now.Second
    $digits = [char[]](0x06F0..0x06F9 | ForEach-Object { [char]$_ })
    $toPersian = { param([string]$value) -join ($value.ToCharArray() | ForEach-Object { $digit = [int]$_ - [int][char]'0'; if ($digit -ge 0 -and $digit -le 9) { $digits[$digit] } else { $_ } }) }
    $date = & $toPersian $date
    $time = & $toPersian $time
    $prefix = ConvertFrom-Json '"\u0646\u0633\u062e\u0647-\u0628\u0627\u0632\u06af\u0634\u062a-\u0628\u06a9\u200c\u0627\u0646\u062f__\u062a\u0627\u0631\u06cc\u062e-"'
    $timeLabel = ConvertFrom-Json '"\u0633\u0627\u0639\u062a-"'
    return $prefix + $date + '__' + $timeLabel + $time
}

function Get-ApiListenerIds {
    return @(Get-NetTCPConnection -State Listen -LocalPort 3116 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)
}

function Stop-RahyarApi {
    foreach ($processId in (Get-ApiListenerIds)) {
        $processInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $processId"
        $knownCommand = $processInfo -and ($processInfo.CommandLine.Contains("require('./dist/main.js')") -or $processInfo.CommandLine.Contains('scripts/start-app.cjs server'))
        if (-not $knownCommand) { throw "Port 3116 is owned by an unknown process (PID $processId); refusing to stop it." }
        Stop-Process -Id $processId -Force
    }
    $deadline = (Get-Date).AddSeconds(20)
    while ((Get-ApiListenerIds).Count -gt 0 -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 250 }
    if ((Get-ApiListenerIds).Count -gt 0) { throw 'The Rahyar API did not release port 3116.' }
}

function Start-RahyarApi {
    New-Item -ItemType Directory -Path $LogRoot -Force | Out-Null
    $node = (Get-Command node.exe).Source
    Start-Process -FilePath $node -ArgumentList 'scripts/start-app.cjs server' -WorkingDirectory $BackendRoot -WindowStyle Hidden -RedirectStandardOutput $OutputLog -RedirectStandardError $ErrorLog | Out-Null
    $deadline = (Get-Date).AddSeconds(60)
    while ((Get-Date) -lt $deadline) {
        if ((Get-ApiListenerIds).Count -gt 0) {
            try {
                $response = Invoke-WebRequest -Uri 'http://127.0.0.1:3116/' -UseBasicParsing -TimeoutSec 5
                if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 400) { return }
            } catch {
                if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 401) { return }
                Start-Sleep -Milliseconds 500
            }
        } else { Start-Sleep -Milliseconds 500 }
    }
    throw "The Rahyar API did not become healthy. See $ErrorLog"
}

function Remove-SourceJunction {
    param([string]$Name, [string]$ExpectedTarget)
    $linkPath = Join-Path $BackendRoot $Name
    if (-not (Test-Path -LiteralPath $linkPath)) { return }
    $item = Get-Item -LiteralPath $linkPath -Force
    if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -eq 0 -or $item.LinkType -ne 'Junction') {
        throw "Refusing to remove a non-junction source path: $linkPath"
    }
    $target = [IO.Path]::GetFullPath(($item.Target -join ''))
    if (-not $target.Equals([IO.Path]::GetFullPath($ExpectedTarget), [StringComparison]::OrdinalIgnoreCase)) {
        throw "Refusing to remove a junction with an unexpected target: $linkPath -> $target"
    }
    [IO.Directory]::Delete([IO.Path]::GetFullPath($linkPath), $false)
}

if (-not $Stage.StartsWith($StageRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw "The build stage must stay inside $StageRoot."
}
if (-not (Test-Path -LiteralPath (Join-Path $Stage 'main.js'))) { throw "The staged API entry was not found: $Stage\main.js" }
if (-not (Test-Path -LiteralPath (Join-Path $Stage 'rahcom\data\uso-sites.json'))) { throw 'The staged USO sites data asset is missing.' }
if (-not (Test-Path -LiteralPath $ActiveBuild)) { throw 'The active API build is missing; refusing to publish without a rollback copy.' }
$activeItem = Get-Item -LiteralPath $ActiveBuild -Force
if (($activeItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'The active API build unexpectedly is a reparse point.' }
$sourceHash = (Get-FileHash -Algorithm SHA256 (Join-Path $BackendRoot 'src\rahcom\data\uso-sites.json')).Hash
$stageHash = (Get-FileHash -Algorithm SHA256 (Join-Path $Stage 'rahcom\data\uso-sites.json')).Hash
if ($sourceHash -ne $stageHash) { throw 'The staged USO sites data asset does not match source.' }
$listeners = @(Get-ApiListenerIds)
if ($listeners.Count -ne 1) { throw "Expected exactly one API listener on port 3116; found $($listeners.Count)." }
$oldProcess = Get-CimInstance Win32_Process -Filter "ProcessId = $($listeners[0])"
if (-not $oldProcess -or ($oldProcess.CommandLine -notlike "*require('./dist/main.js')*" -and $oldProcess.CommandLine -notlike '*scripts/start-app.cjs server*')) {
    throw "The API listener is not the known Rahyar backend process (PID $($listeners[0]))."
}

New-Item -ItemType Directory -Path $BackupRoot -Force | Out-Null
$BackupBuild = Join-Path $BackupRoot (Get-ReleaseBackupName)
if (Test-Path -LiteralPath $BackupBuild) { throw "Rollback folder already exists: $BackupBuild" }
Stop-RahyarApi
Move-Item -LiteralPath $ActiveBuild -Destination $BackupBuild
try {
    Move-Item -LiteralPath $Stage -Destination $ActiveBuild
    $InstalledNewBuild = $true
    Start-RahyarApi
} catch {
    try {
        Stop-RahyarApi
        if ($InstalledNewBuild -and (Test-Path -LiteralPath $ActiveBuild)) {
            $failedPrefix = ConvertFrom-Json '"\u0646\u0633\u062e\u0647-\u0646\u0627\u0645\u0648\u0641\u0642-\u0628\u06a9\u200c\u0627\u0646\u062f-"'
            Move-Item -LiteralPath $ActiveBuild -Destination (Join-Path $BackupRoot ($failedPrefix + $BuildStamp))
        }
        if ((Test-Path -LiteralPath $BackupBuild) -and -not (Test-Path -LiteralPath $ActiveBuild)) {
            Move-Item -LiteralPath $BackupBuild -Destination $ActiveBuild
            Start-RahyarApi
        }
    } catch { Write-Error "Automatic API rollback could not restart the previous release: $($_.Exception.Message)" }
    throw
}

Remove-SourceJunction 'dist' $ActiveBuild
Remove-SourceJunction 'dist-backups' $BackupRoot
Remove-SourceJunction 'data-backups' (Join-Path $OpsRoot 'data-backups')
Remove-SourceJunction '.deploy-logs' $LogRoot
Remove-SourceJunction '.stage-settings' (Join-Path $BuildRoot 'settings-staging')
Remove-SourceJunction '.temp' (Join-Path $OpsRoot 'temp\tools')
Remove-SourceJunction '.tmp' (Join-Path $OpsRoot 'temp\scratch')

[pscustomobject]@{
    ActiveBuild = $ActiveBuild
    RollbackBuild = $BackupBuild
    LocalApiUrl = 'http://127.0.0.1:3116/'
    StartupLog = $OutputLog
    DataAssetHash = $stageHash
} | Format-List
