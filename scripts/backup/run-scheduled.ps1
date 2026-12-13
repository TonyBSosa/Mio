param([Parameter(Mandatory=$true)][string]$Config,[switch]$Force,[switch]$Probe)
$ErrorActionPreference='Stop'
$state=Split-Path -Parent $Config
try {
  if ((Get-TimeZone).Id -ne 'Central America Standard Time') { throw 'TIMEZONE_REJECTED' }
  # Un trigger de inicio de sesión recupera la ejecución perdida sin pedir contraseña.
  $lastBoundary=[DateTime]::Today.AddHours(20)
  if ([DateTime]::Now -lt $lastBoundary) { $lastBoundary=$lastBoundary.AddDays(-1) }
  $last=$null
  $log=Join-Path $state 'runs.jsonl'
  if (Test-Path -LiteralPath $log) {
    foreach($line in (Get-Content -LiteralPath $log -Tail 200)) {
      try { $row=$line|ConvertFrom-Json; if($row.status -in @('SUCCESS','LOCAL_VERIFIED')) { $last=[DateTimeOffset]::Parse($row.timestamp).LocalDateTime } } catch {}
    }
  }
  if(-not $Force -and -not $Probe -and $last -and $last -ge $lastBoundary) { exit 0 }
  $node=(Get-Content -LiteralPath (Join-Path $state 'node-path.txt') -Raw).Trim()
  $command=if($Probe){'probe'}else{'run'}
  & $node (Join-Path $PSScriptRoot 'real.cjs') $command $Config >> (Join-Path $state 'scheduler.log') 2>&1
  exit $LASTEXITCODE
} catch {
  Add-Content -LiteralPath (Join-Path $state 'scheduler.log') -Value ('{"status":"FAILED","code":"SCHEDULER_FAILED","timestamp":"'+[DateTime]::UtcNow.ToString('o')+'"}')
  exit 1
}
