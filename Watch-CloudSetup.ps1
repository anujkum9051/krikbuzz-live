# Windows workstation preview. Only restart processes created by this invocation.
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$work=(Resolve-Path ../../work).Path
$jdk=Get-ChildItem $work -Directory -Filter 'jdk21*'|Select-Object -First 1
. "$PSScriptRoot\Cloud-Environment.ps1"
function Set-KrikbuzzStatus([string]$message){
 Write-Output $message | Out-Host
 Add-Content -Path .private/preview-status.log -Value "$(Get-Date -Format s) $message"
}
function Start-KrikbuzzApi([bool]$cloud){
 try{
  if($cloud){
   Set-KrikbuzzEnvironment
  }else{
   $env:JWT_SECRET=Get-Content "$work/key.txt"
   $env:ADMIN_EMAIL='desk@example.test'
   $env:ADMIN_PASSWORD=Get-Content "$work/admin.txt"
   $env:GROQ_API_KEY=''
   $env:MONGODB_URI='mongodb://127.0.0.1:27189/preview'
  }
  $env:PORT='8088'
  $env:SERVER_ADDRESS='127.0.0.1'
  $env:FRONTEND_URL='http://localhost:5188'
  $env:LOGGING_LEVEL_ROOT='OFF'
  $env:SPRING_MAIN_BANNER_MODE='off'
  $p=Start-Process -FilePath "$($jdk.FullName)/bin/java.exe" -WorkingDirectory $PSScriptRoot -ArgumentList '-XX:TieredStopAtLevel=1 -XX:ActiveProcessorCount=2 -Xmx384m -jar backend/target/krikbuzz-live.jar' -WindowStyle Hidden -PassThru
  return $p
 }finally{Clear-KrikbuzzEnvironment}
}
function Start-KrikbuzzUi {
 Start-Process -FilePath node.exe -WorkingDirectory "$PSScriptRoot/frontend" -ArgumentList 'node_modules/vite/bin/vite.js preview --port 5188 --strictPort' -WindowStyle Hidden -PassThru
}
function Wait-KrikbuzzApi($p){
 for($i=0;$i -lt 110;$i++){
  if($p.HasExited){return $false}
  try{
   $r=Invoke-RestMethod -Uri http://127.0.0.1:8088/api/health -TimeoutSec 2
   if($r.status -eq 'ok' -and !$p.HasExited){return $true}
  }catch{}
  Start-Sleep -Seconds 1
 }
 return $false
}
function Stop-KrikbuzzChild($p){
 if($null -ne $p -and !$p.HasExited){$p.Kill();$p.WaitForExit()}
}
function Test-KrikbuzzCloud([string]$name){
 $ErrorActionPreference='Continue'
 $lines=& powershell.exe -NoProfile -File ./Verify-Cloud.ps1 $name 2>&1 | ForEach-Object {[string]$_}
 $ok=$LASTEXITCODE -eq 0
 if($ok){
  if($name -eq 'Atlas'){$ok=[bool]($lines -match '^Restart restored complete snapshot Atlas [0-9]+$')}
  else{$ok=[bool]($lines -match '^Live Groq commentary, grounded rate, allowed and blocked chat passed$')}
 }
 if($ok){Set-KrikbuzzStatus "$name PASS"}else{
  Set-KrikbuzzStatus "$name FAIL"
  foreach($label in @('Atlas DNS lookup failed','Atlas TLS handshake failed','Atlas server selection timeout','Atlas authentication rejected','Atlas role denied','boot failed','no state','No accepted Groq commentary','Unexpected response','AssertionError','Existing simulator is paused','ECONNREFUSED','Cannot find path','invalid for use','Cloud test did not pass')){
   if($lines -match $label){Set-KrikbuzzStatus $label}
  }
 }
 return $ok
}
$seen=''
$api=$null
$ui=$null
try{
 $api=Start-KrikbuzzApi $false
 $ui=Start-KrikbuzzUi
 if(!(Wait-KrikbuzzApi $api) -or $ui.HasExited){throw 'Local preview startup failed'}
 Set-KrikbuzzStatus 'Local preview ready. Waiting for Save and Continue.'
 while(!$api.HasExited){
  Start-Sleep 2
  if(!(Test-Path .private/cloud.ready)){continue}
  $version=Get-Content .private/cloud.ready
  if(!$version -or $version -eq $seen){continue}
  $seen=$version
  Set-KrikbuzzStatus 'Checking encrypted settings'
  try{Set-KrikbuzzEnvironment}catch{Set-KrikbuzzStatus 'Encrypted settings unavailable';continue}finally{Clear-KrikbuzzEnvironment}
  $atlas=Test-KrikbuzzCloud 'Atlas'
  $groq=Test-KrikbuzzCloud 'Groq'
  if(!$atlas -or !$groq){Set-KrikbuzzStatus 'Local preview retained. Save corrected settings to retry.';continue}
  Stop-KrikbuzzChild $api
  $api=Start-KrikbuzzApi $true
  if(!(Wait-KrikbuzzApi $api)){
   Stop-KrikbuzzChild $api
   $api=Start-KrikbuzzApi $false
   Set-KrikbuzzStatus 'Combined startup failed. Local preview restored.'
   continue
  }
  Set-Content .private/cloud.running -Value $api.Id
  Stop-KrikbuzzChild $ui
  $ui=Start-KrikbuzzUi
  $env:TEST_URL='http://127.0.0.1:8088'
  $ErrorActionPreference='Continue'
  & node tests/public.mjs *> $null
  $passed=($LASTEXITCODE -eq 0)
  try{$passed=$passed -and !$ui.HasExited -and (Invoke-WebRequest -UseBasicParsing http://localhost:5188 -TimeoutSec 6).StatusCode -eq 200}catch{$passed=$false}
  if($passed){Set-KrikbuzzStatus 'Atlas and Groq preview ready. API and frontend smoke checks PASS.'}
  else{Set-KrikbuzzStatus 'Combined preview smoke check failed.'}
  $api.WaitForExit()
  break
 }
}finally{
 Stop-KrikbuzzChild $api
 Stop-KrikbuzzChild $ui
 if((Test-Path .private/cloud.running) -and (Get-Content .private/cloud.running) -eq $api.Id){Remove-Item -LiteralPath .private/cloud.running}
}
