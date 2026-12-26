#Requires -Version 7.0
# Generate once under the current Windows account. No secrets on stdout or disk in plaintext.
$ErrorActionPreference = 'Stop'
if (-not $IsWindows) {throw 'This tool requires Windows DPAPI.'}
$path = Join-Path $PSScriptRoot '.private/vapid.dpapi'
if (Test-Path (Join-Path $PSScriptRoot '.private/vapid.json')) { throw 'Reuse the existing VAPID key. Do not rotate active subscriptions.' }
function ConvertTo-WebKeyPart([byte[]]$Value) {
  return [Convert]::ToBase64String($Value).TrimEnd('=').Replace('+','-').Replace('/','_')
}
if (!(Test-Path $path)) {
  [void][IO.Directory]::CreateDirectory((Split-Path $path))
  $key = [Security.Cryptography.ECDsa]::Create([Security.Cryptography.ECCurve+NamedCurves]::nistP256)
  try {
    $parameters = $key.ExportParameters($true)
    $jwk = @{ kty='EC'; crv='P-256'; x=(ConvertTo-WebKeyPart $parameters.Q.X); y=(ConvertTo-WebKeyPart $parameters.Q.Y); d=(ConvertTo-WebKeyPart $parameters.D) } | ConvertTo-Json -Compress
    $encrypted = ConvertFrom-SecureString (ConvertTo-SecureString $jwk -AsPlainText -Force)
    $stream = [IO.File]::Open($path,[IO.FileMode]::CreateNew)
    try { $stream.Write([Text.Encoding]::ASCII.GetBytes($encrypted)) } finally { $stream.Dispose() }
  } finally {
    $key.Dispose()
    Remove-Variable jwk,parameters -ErrorAction SilentlyContinue
  }
}
$protected = ConvertTo-SecureString ([IO.File]::ReadAllText($path))
try {
  $parts = [Net.NetworkCredential]::new('', $protected).Password | ConvertFrom-Json
  if ($parts.crv -ne 'P-256' -or $parts.kty -ne 'EC') { throw 'Invalid private key type' }
  foreach ($field in 'x','y','d') {
    if ($parts.$field -cnotmatch '^[A-Za-z0-9_-]{43}$') { throw 'Invalid private key encoding' }
  }
  Write-Output 'VAPID key available in Windows DPAPI. No hosting changes.'
} finally { $protected.Dispose(); Remove-Variable parts -ErrorAction SilentlyContinue }
