$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$work=(Resolve-Path ../../work).Path
$java=Get-ChildItem $work -Directory -Filter 'jdk21*'|Select-Object -First 1
if (!$java -or !(Test-Path "$work/mongod.exe") -or !(Test-Path backend/target/krikbuzz-live.jar)) {
 throw 'Use start-compose.ps1 on a new machine. This shortcut uses the local workspace tools.'
}
function Test-KrikbuzzPort([int]$port) {
 foreach ($address in [Net.Dns]::GetHostAddresses('localhost')) {
  $client=[Net.Sockets.TcpClient]::new($address.AddressFamily)
  try { $client.Connect($address,$port); return $true } catch {} finally {$client.Dispose()}
 }
 return $false
}
$cloud=(Test-Path .private/atlas.dpapi) -and (Test-Path .private/groq.dpapi)
if ($cloud -and !(Test-KrikbuzzPort 8088)){
 Start-Process -WindowStyle Hidden -FilePath powershell.exe -WorkingDirectory $PSScriptRoot -ArgumentList '-NoProfile -File .\Run-CloudBackend.ps1' -PassThru | Select-Object Id
}
if (!$cloud -and !(Test-KrikbuzzPort 27189)){
 Start-Process -WindowStyle Hidden -FilePath "$work/mongod.exe" -WorkingDirectory $work -ArgumentList '--dbpath db --port 27189 --bind_ip 127.0.0.1 --logpath mongo.log' -PassThru | Select-Object Id
}
if (!$cloud -and !(Test-KrikbuzzPort 8088)){
 $env:JWT_SECRET=Get-Content "$work/key.txt"
 $env:ADMIN_EMAIL='desk@example.test'
 $env:ADMIN_PASSWORD=Get-Content "$work/admin.txt"
 $env:MONGODB_URI='mongodb://127.0.0.1:27189/preview'
 $env:FRONTEND_URL='http://localhost:5188'
 $env:PORT='8088'
 $env:SERVER_ADDRESS='127.0.0.1'
 Start-Process -WindowStyle Hidden -FilePath "$($java.FullName)/bin/java.exe" -ArgumentList '-jar backend/target/krikbuzz-live.jar' -RedirectStandardOutput "$work/local.log" -PassThru | Select-Object Id
}
foreach($secretName in @('MONGODB_URI','JWT_SECRET','ADMIN_PASSWORD','GROQ_API_KEY')){[Environment]::SetEnvironmentVariable($secretName,$null,'Process')}
if (!(Test-KrikbuzzPort 5188)){
 Start-Process -WindowStyle Hidden -FilePath 'node.exe' -WorkingDirectory "$PSScriptRoot/frontend" -ArgumentList 'node_modules/vite/bin/vite.js preview --port 5188 --strictPort' -PassThru | Select-Object Id
}
Write-Output 'Open http://localhost:5188 after the server starts. Save the printed process IDs if you want to stop them later.'

