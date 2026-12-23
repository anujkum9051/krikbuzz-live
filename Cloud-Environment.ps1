$ErrorActionPreference='Stop'
function Read-KrikbuzzSecret([string]$Name){
 $file=Join-Path $PSScriptRoot ".private/$Name.dpapi"
 try{
  $encrypted=Get-Content -LiteralPath $file -ErrorAction Stop | ConvertTo-SecureString
  return [Net.NetworkCredential]::new('',$encrypted).Password
 }catch{throw "Missing or unreadable encrypted $Name settings. Run Configure-Cloud.ps1 from your Windows account."}
}
function Initialize-KrikbuzzRandom([string]$Name){
 $file=Join-Path $PSScriptRoot ".private/$Name.dpapi"
 if(!(Test-Path -LiteralPath $file)){
  $entropy=New-Object byte[] 40
  $generator=[Security.Cryptography.RandomNumberGenerator]::Create()
  try{$generator.GetBytes($entropy)}finally{$generator.Dispose()}
  ConvertTo-SecureString ([Convert]::ToBase64String($entropy)) -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -Encoding ASCII -LiteralPath $file
 }
}
function Set-KrikbuzzEnvironment {
 $env:MONGODB_URI=Read-KrikbuzzSecret atlas
 if($env:MONGODB_URI -notmatch '^mongodb\+srv://[^/]+\.mongodb\.net/krikbuzz\?'){throw 'Run Configure-Cloud.ps1 -Provider Atlas to configure krikbuzz.'}
 $env:GROQ_API_KEY=Read-KrikbuzzSecret groq
 $env:GROQ_MODEL='openai/gpt-oss-20b'
 $env:GROQ_RPM='10'
 $env:GROQ_RPD='100'
 Initialize-KrikbuzzRandom jwt
 Initialize-KrikbuzzRandom admin
 $env:JWT_SECRET=Read-KrikbuzzSecret jwt
 $env:ADMIN_EMAIL='desk@example.test'
 $env:ADMIN_PASSWORD=Read-KrikbuzzSecret admin
 $env:PORT='8088'
 $env:FRONTEND_URL='http://localhost:5188'
 $env:SERVER_ADDRESS='127.0.0.1'
 $env:LOGGING_LEVEL_ORG_MONGODB_DRIVER='OFF'
 $env:SPRING_MAIN_BANNER_MODE='off'
}
function Clear-KrikbuzzEnvironment {
 foreach($key in @('MONGODB_URI','JWT_SECRET','ADMIN_EMAIL','ADMIN_PASSWORD','GROQ_API_KEY','ATLAS_TEST_URI')){
  [Environment]::SetEnvironmentVariable($key,$null,'Process')
 }
}
