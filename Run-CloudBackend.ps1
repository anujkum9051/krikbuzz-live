$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
. "$PSScriptRoot\Cloud-Environment.ps1"
$jdk=Get-ChildItem ../../work -Directory -Filter 'jdk21*' -ErrorAction SilentlyContinue|Select-Object -First 1
$java=if($jdk){"$($jdk.FullName)\bin\java.exe"}else{'java.exe'}
try{
 Set-KrikbuzzEnvironment
 Set-Content .private/cloud.running -Value $PID
 Write-Output 'Starting Krikbuzz on loopback with Atlas database krikbuzz and Groq.'
 $ErrorActionPreference='Continue'
 & $java '-XX:TieredStopAtLevel=1' '-XX:ActiveProcessorCount=2' '-Xmx384m' -jar backend/target/krikbuzz-live.jar 2>&1 | ForEach-Object {
  $line=[string]$_
  if($line -match 'Started App in'){Write-Output 'Backend ready'}
  elseif($line -match 'MongoSecurityException|Authentication failed'){Write-Output 'Atlas authentication failed'}
  elseif($line -match 'UnknownHostException|MongoConfigurationException'){Write-Output 'Atlas DNS or configuration issue'}
  elseif($line -match 'MongoTimeoutException'){Write-Output 'Atlas connection timed out'}
  elseif($line -match 'SSLHandshakeException'){Write-Output 'TLS handshake failed'}
  elseif($line -match 'MongoCommandException'){Write-Output 'MongoDB command failed'}
  elseif($line -match 'APPLICATION FAILED TO START'){Write-Output 'Backend startup failed'}
 }
 exit $LASTEXITCODE
}finally{Clear-KrikbuzzEnvironment; if((Get-Content .private/cloud.running -ErrorAction SilentlyContinue) -eq $PID){Remove-Item -LiteralPath .private/cloud.running -ErrorAction SilentlyContinue}}
