param([ValidateSet("Atlas","Groq","Both")]$Provider="Both")
$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
$dir=New-Item -ItemType Directory -Force .private
if ($Provider -ne "Groq") {
 $cluster=(Read-Host 'Atlas SRV hostname only, ending in .mongodb.net').Trim()
 if ($cluster -notmatch '^[a-zA-Z0-9.-]+\.mongodb\.net$'){throw 'Invalid Atlas hostname'}
 $name=Read-Host 'Database username limited to krikbuzz_test'
 $password=Read-Host 'Database password' -AsSecureString
 $raw=[Net.NetworkCredential]::new('',$password).Password
 $uri="mongodb+srv://$([uri]::EscapeDataString($name)):$([uri]::EscapeDataString($raw))@$cluster/krikbuzz_test?retryWrites=true&w=majority&authSource=admin"
 ConvertTo-SecureString $uri -AsPlainText -Force | ConvertFrom-SecureString | Set-Content "$dir/atlas.dpapi"
 Remove-Variable raw,uri,password
}
if ($Provider -ne "Atlas"){
 Read-Host 'Free-tier Groq test API key' -AsSecureString | ConvertFrom-SecureString | Set-Content "$dir/groq.dpapi"
}
Write-Output 'Encrypted for this Windows account. Keep .private out of backups and Git.'
