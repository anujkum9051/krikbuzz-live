param([ValidateSet('Atlas','Groq')]$Provider='Atlas')
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$jdk=Get-ChildItem ../../work -Filter 'jdk21*' -Directory -ErrorAction SilentlyContinue|Select-Object -First 1
if ($jdk){$env:Path="$($jdk.FullName)\bin;$env:Path"}
if ($Provider -eq 'Atlas' -and (Test-Path .private/cloud.running)){
 throw 'Stop the running cloud simulator before the two-process recovery test.'
}
$env:JAVA_TOOL_OPTIONS='-XX:TieredStopAtLevel=1 -XX:ActiveProcessorCount=2 -Xmx384m'
$secret=Get-Content ".private/$Provider.dpapi" | ConvertTo-SecureString
try {
 if ($Provider -eq 'Atlas'){
  $env:ATLAS_TEST_URI=[Net.NetworkCredential]::new('',$secret).Password
  node tests/restart.mjs
 }else{
  $env:GROQ_API_KEY=[Net.NetworkCredential]::new('',$secret).Password
  if (!$env:MONGO_PORT -and (Test-Path ../../work/mongod.exe)){$env:MONGO_PORT='27189'}
  node tests/provider.mjs
 }
 if ($LASTEXITCODE){throw 'Cloud test did not pass.'}
} finally {
 Remove-Item Env:ATLAS_TEST_URI,Env:GROQ_API_KEY -ErrorAction SilentlyContinue
}
