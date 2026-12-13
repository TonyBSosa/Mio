param(
 [Parameter(Mandatory=$true)][string]$MongoProfile,
 [Parameter(Mandatory=$true)][string]$StorageProfile,
 [Parameter(Mandatory=$true)][string]$ToolsDir,
 [string]$CloudRoot='G:\Mi unidad',
 [string]$Destination,
 [switch]$StartNow
)
$ErrorActionPreference='Stop'
$state=Join-Path $env:LOCALAPPDATA 'MIO/Backups'
$phase='PATHS'
try {
 if((Get-TimeZone).Id -ne 'Central America Standard Time') {throw 'TIMEZONE_REJECTED'}
 if(-not $CloudRoot -or -not (Test-Path -LiteralPath $CloudRoot -PathType Container)){throw 'CLOUD_ROOT_REQUIRED'}
 if(-not $Destination){$Destination=Join-Path $CloudRoot 'MIO-Backups/mio_staging'}
 $CloudRoot=[IO.Path]::GetFullPath($CloudRoot);$Destination=[IO.Path]::GetFullPath($Destination)
 if(-not $Destination.StartsWith($CloudRoot.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'DESTINATION_REJECTED'}
 $phase='DIRECTORY'
 New-Item -ItemType Directory -Path $state -Force|Out-Null
 $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User
 $existingAcl=Get-Acl -LiteralPath $state
 if(-not $existingAcl.AreAccessRulesProtected){
   $acl=New-Object Security.AccessControl.DirectorySecurity
   $acl.SetAccessRuleProtection($true,$false)
   $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow')))
   Set-Acl -LiteralPath $state -AclObject $acl
 } else {
   foreach($rule in $existingAcl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){
     if($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference -ne $sid){throw 'STATE_NOT_PRIVATE'}
   }
 }
 $permanentTools=Join-Path $state 'tools';New-Item -ItemType Directory -Path $permanentTools -Force|Out-Null
 $phase='TOOLS'
 Copy-Item -LiteralPath (Join-Path $ToolsDir 'mongodump.exe') -Destination $permanentTools
 $nodeSource=(Get-Command node -ErrorAction Stop).Source
 $runtime=Join-Path $state 'runtime';New-Item -ItemType Directory -Path $runtime -Force|Out-Null
 $node=Join-Path $runtime 'node.exe'
 if([IO.Path]::GetFullPath($nodeSource) -ne [IO.Path]::GetFullPath($node)){Copy-Item -LiteralPath $nodeSource -Destination $node -Force}
 Set-Content -LiteralPath (Join-Path $state 'node-path.txt') -Value $node -Encoding utf8
 $inputFile=Join-Path $state 'setup-input.json'
 @{mongoProfile=$MongoProfile;storageProfile=$StorageProfile;stateDir=$state;cloudRoot=$CloudRoot;destination=$Destination;toolsDir=$permanentTools}|ConvertTo-Json|Set-Content -LiteralPath $inputFile -Encoding utf8
 $phase='CONFIGURATION'
 try { & $node (Join-Path $PSScriptRoot 'configure.cjs') $inputFile; if($LASTEXITCODE -ne 0){throw 'CONFIGURATION_FAILED'} }
 finally {Remove-Item -LiteralPath $inputFile -ErrorAction SilentlyContinue}
 $phase='TASK'
 $taskName='MIO-Respaldo-Diario'
 # Install a small runtime snapshot so switching Git branches cannot remove the scheduled runner.
 $repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
 $installedScripts=Join-Path $runtime 'scripts/backup'
 $installedDev=Join-Path $runtime 'scripts/dev'
 $installedServices=Join-Path $runtime 'backend/src/services'
 $installedBackend=Join-Path $runtime 'backend'
 foreach($folder in @($installedScripts,$installedDev,$installedServices)){New-Item -ItemType Directory -Path $folder -Force|Out-Null}
 foreach($name in @('real.cjs','run-scheduled.ps1')){Copy-Item -LiteralPath (Join-Path $PSScriptRoot $name) -Destination $installedScripts -Force}
 Copy-Item -LiteralPath (Join-Path $repo 'scripts/dev/backup.cjs') -Destination $installedDev -Force
 Copy-Item -LiteralPath (Join-Path $repo 'backend/src/services/operationalLog.js') -Destination $installedServices -Force
 $modules=& $node -e "process.stdout.write(require('node:fs').realpathSync(process.argv[1]))" (Join-Path $repo 'backend/node_modules')
 if($LASTEXITCODE -ne 0){throw 'DEPENDENCIES_REQUIRED'}
 $moduleLink=Join-Path $installedBackend 'node_modules'
 if(-not (Test-Path -LiteralPath $moduleLink)){New-Item -ItemType Junction -Path $moduleLink -Target $modules|Out-Null}
 $script=Join-Path $installedScripts 'run-scheduled.ps1'
 $arguments='-NoProfile -NonInteractive -WindowStyle Hidden -File "'+$script+'" -Config "'+(Join-Path $state 'config.json')+'"'
 $action=New-ScheduledTaskAction -Execute (Join-Path $env:SystemRoot 'System32/WindowsPowerShell/v1.0/powershell.exe') -Argument $arguments -WorkingDirectory $installedScripts
 $user=[Security.Principal.WindowsIdentity]::GetCurrent().Name
 $daily=New-ScheduledTaskTrigger -Daily -At '20:00'
 $logon=New-ScheduledTaskTrigger -AtLogOn -User $user
 $principal=New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
 $settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 2) -RestartCount 2 -RestartInterval (New-TimeSpan -Minutes 15) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
 $existing=Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
 if($existing){
   $oldArguments='-NoProfile -NonInteractive -WindowStyle Hidden -File "'+(Join-Path $PSScriptRoot 'run-scheduled.ps1')+'" -Config "'+(Join-Path $state 'config.json')+'"'
   if($existing.Actions.Arguments -notin @($arguments,$oldArguments)){throw 'TASK_OWNERSHIP_REJECTED'}
   Set-ScheduledTask -TaskName $taskName -Action $action -Trigger @($daily,$logon) -Principal $principal -Settings $settings|Out-Null
 } else {
   Register-ScheduledTask -TaskName $taskName -Action $action -Trigger @($daily,$logon) -Principal $principal -Settings $settings -Description 'MIO: Atlas mio_staging y Storage cifrados; 20:00 Honduras; retención siete días verificados; Google Drive Desktop.'|Out-Null
 }
 Enable-ScheduledTask -TaskName $taskName|Out-Null
 if($StartNow){Start-ScheduledTask -TaskName $taskName}
 Write-Output ('CONFIGURED: '+$taskName+'; destino '+$Destination+'; clave fuera de Google Drive; requiere sesión de usuario abierta.')
} catch {Write-Output ('CONFIGURATION_FAILED: '+$phase+'; '+$_.Exception.GetType().Name);exit 1}
