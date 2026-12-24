# Puts one build of Immortal on AWS. Safe to run again: it updates what is there.
# The web app is built with a stand-in server address, filled in here.
# $Release holds server.zip and web.zip from build.sh (web.zip = the contents of web/).
param([Parameter(Mandatory)][string]$Profile, [Parameter(Mandatory)][string]$Release, [string]$Region = "us-east-1", [string]$Stack = "immortal")
$env:AWS_PROFILE = $Profile; $env:AWS_REGION = $Region; $env:AWS_PAGER = ""
function Check($what) { if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: $what"; exit 1 } }
$account = aws sts get-caller-identity --query Account --output text; Check "sign-in"
$bucket = "immortal-releases-$account"
$found = aws s3api list-buckets --query "Buckets[?Name=='$bucket'].Name" --output text; Check "list buckets"
if (-not $found) { aws s3 mb "s3://$bucket"; Check "release bucket" }
$hash = (Get-FileHash "$Release\server.zip" -Algorithm SHA256).Hash.Substring(0, 16).ToLower()
$key = "server-$hash.zip"
aws s3 cp "$Release\server.zip" "s3://$bucket/$key" --only-show-errors; Check "upload server"

aws cloudformation deploy --stack-name $Stack --template-file "$Release\template.yaml" --capabilities CAPABILITY_IAM --no-fail-on-empty-changeset --parameter-overrides "CodeBucket=$bucket" "CodeKey=$key"; Check "deploy"
function Output-Of($name) { aws cloudformation describe-stacks --stack-name $Stack --query "Stacks[0].Outputs[?OutputKey=='$name'].OutputValue" --output text }
$address = Output-Of "Address"; $api = (Output-Of "ApiAddress").TrimEnd("/"); $app = Output-Of "WebAppId"

$zip = Join-Path ([IO.Path]::GetTempPath()) ("immortal-web-" + [guid]::NewGuid() + ".zip")
Copy-Item "$Release\web.zip" $zip
# Edited inside the zip: PowerShell 5's Compress-Archive writes backslash paths, which break on Amplify.
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::Open($zip, "Update"); $filled = 0
foreach ($name in @($archive.Entries | Where-Object { $_.FullName -match "\.(js|html)$" } | ForEach-Object { $_.FullName })) {
  $entry = $archive.GetEntry($name)
  $reader = New-Object IO.StreamReader($entry.Open(), (New-Object Text.UTF8Encoding $false)); $text = $reader.ReadToEnd(); $reader.Dispose()
  $new = $text.Replace("https://immortal-api.invalid", $api).Replace("https://immortal-app-14903.web.app", $address)
  if ($new -ne $text) {
    if ($text.Contains("https://immortal-api.invalid")) { $filled++ }
    $entry.Delete()
    $writer = New-Object IO.StreamWriter($archive.CreateEntry($name).Open(), (New-Object Text.UTF8Encoding $false)); $writer.Write($new); $writer.Dispose()
  }
}
$archive.Dispose()
if ($filled -eq 0) { Write-Host "FAILED: web.zip has no stand-in server address; build it with build.sh"; exit 1 }
$job = aws amplify create-deployment --app-id $app --branch-name live --output json | ConvertFrom-Json; Check "web release"
Invoke-WebRequest -UseBasicParsing -Method Put -InFile $zip -ContentType "application/zip" -Uri $job.zipUploadUrl | Out-Null
Remove-Item $zip
aws amplify start-deployment --app-id $app --branch-name live --job-id $job.jobId --query "jobSummary.status" --output text; Check "start web release"
do { Start-Sleep 3; $state = aws amplify get-job --app-id $app --branch-name live --job-id $job.jobId --query "job.summary.status" --output text } while ($state -in "PENDING", "PROVISIONING", "RUNNING")
Write-Host "Web release: $state"
if ($state -ne "SUCCEED") { exit 1 }
Write-Host "WEB: $address"
Write-Host "SERVER: $api"
