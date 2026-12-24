# Makes the free Atlas database and saves its address, encrypted, in AWS Parameter Store.
# Needs "atlas auth login" and "aws login" first. The password is random and is never shown.
param([Parameter(Mandatory)][string]$Profile, [string]$Region = "us-east-1")
$env:Path += ";C:\Program Files (x86)\MongoDB Atlas CLI"
function Check($what) { if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: $what"; exit 1 } }
$projects = (atlas projects list -o json | ConvertFrom-Json).results; Check "list projects"
$project = ($projects | Where-Object { $_.name -eq "Immortal" }).id
if (-not $project) { $project = (atlas projects create Immortal -o json | ConvertFrom-Json).id; Check "project" }
$clusters = (atlas clusters list --projectId $project -o json | ConvertFrom-Json).results; Check "list clusters"
if (-not ($clusters | Where-Object { $_.name -eq "immortal" })) {
  atlas clusters create immortal --projectId $project --provider AWS --region US_EAST_1 --tier M0 | Out-Null; Check "free cluster"
}
atlas clusters watch immortal --projectId $project; Check "cluster start"
# Lambda has no fixed address, so the password and TLS are what protect the database.
atlas accessLists create "0.0.0.0/0" --type cidrBlock --comment "AWS Lambda has no fixed address" --projectId $project | Out-Null; Check "network access"
$bytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($bytes); $rng.Dispose()
$password = ($bytes | ForEach-Object { $_.ToString("x2") }) -join ""
$users = (atlas dbusers list --projectId $project -o json | ConvertFrom-Json).results; Check "list users"
if ($users | Where-Object { $_.username -eq "immortal-api" }) {
  atlas dbusers update immortal-api --password $password --role "readWrite@immortal" --projectId $project | Out-Null
} else {
  atlas dbusers create --username immortal-api --password $password --role "readWrite@immortal" --projectId $project | Out-Null
}
Check "database user"
$srv = (atlas clusters connectionStrings describe immortal --projectId $project -o json | ConvertFrom-Json).standardSrv; Check "address"
$value = $srv.Replace("mongodb+srv://", "mongodb+srv://immortal-api:$password@") + "/?retryWrites=true&w=majority&appName=immortal"
$file = New-TemporaryFile
try {
  [IO.File]::WriteAllText($file.FullName, (@{ Name = "/immortal/mongo_url"; Type = "SecureString"; Value = $value; Overwrite = $true } | ConvertTo-Json))
  aws ssm put-parameter --cli-input-json "file://$($file.FullName)" --profile $Profile --region $Region | Out-Null; Check "save address"
} finally { Remove-Item $file.FullName -Force }
Write-Host "Database ready: $srv"
