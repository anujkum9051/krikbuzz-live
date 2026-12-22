$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if (!(Test-Path .env)) {
  $bytes=New-Object byte[] 48
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $secret=[Convert]::ToBase64String($bytes)
  (Get-Content .env.example) -replace '^JWT_SECRET=$',"JWT_SECRET=$secret" | Set-Content -Encoding ascii .env
}
docker compose up --build -d
