# Saves the Atlas connection string, encrypted, in AWS Parameter Store.
param([Parameter(Mandatory)][string]$Profile, [string]$Region = "us-east-1")
$secure = Read-Host "Paste the Atlas connection string (it stays hidden), then press Enter" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $value = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim() } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
if ($value -notmatch '^mongodb(\+srv)?://[^<>]+$') { Write-Host "That isn't a finished connection string. Replace <db_password> first."; exit 1 }
$file = New-TemporaryFile
try {
  $json = @{ Name = "/immortal/mongo_url"; Type = "SecureString"; Value = $value; Overwrite = $true } | ConvertTo-Json
  [IO.File]::WriteAllText($file.FullName, $json)
  aws ssm put-parameter --cli-input-json "file://$($file.FullName)" --profile $Profile --region $Region | Out-Null
  if ($LASTEXITCODE -eq 0) { Write-Host "Saved. You can close this window." } else { Write-Host "AWS refused it. Nothing was saved."; exit 1 }
} finally { Remove-Item $file.FullName -Force }
