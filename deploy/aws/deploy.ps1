# Puts one build of Immortal on AWS. Safe to run again: it updates what is there.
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

$stacks = aws cloudformation describe-stacks --query "Stacks[].StackName" --output text; Check "list stacks"
$isNew = ($stacks -split "\s+") -notcontains $Stack
$params = @("CodeBucket=$bucket", "CodeKey=$key")
if ($isNew) {
  $bytes = New-Object byte[] 32
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($bytes); $rng.Dispose()
  $params += "OriginSecret=" + (($bytes | ForEach-Object { $_.ToString("x2") }) -join "")
}
aws cloudformation deploy --stack-name $Stack --template-file "$Release\template.yaml" --capabilities CAPABILITY_IAM --no-fail-on-empty-changeset --parameter-overrides $params; Check "deploy"
function Output-Of($name) { aws cloudformation describe-stacks --stack-name $Stack --query "Stacks[0].Outputs[?OutputKey=='$name'].OutputValue" --output text }
$address = Output-Of "Address"; $site = Output-Of "SiteBucket"; $cdn = Output-Of "DistributionId"
if ($isNew) {
  # The server needs its own public address, which only exists now.
  aws cloudformation deploy --stack-name $Stack --template-file "$Release\template.yaml" --capabilities CAPABILITY_IAM --no-fail-on-empty-changeset --parameter-overrides "PublicAppUrl=$address"; Check "set address"
}
$web = Join-Path ([IO.Path]::GetTempPath()) ("immortal-web-" + [guid]::NewGuid())
Expand-Archive "$Release\web.zip" $web
$index = "$web\index.html"
[IO.File]::WriteAllText($index, [IO.File]::ReadAllText($index).Replace("https://immortal-app-14903.web.app", $address))
# Files with a hash in their name never change; the page itself is always checked again.
aws s3 cp $web "s3://$site" --recursive --exclude "*" --include "_expo/*" --include "assets/*" --cache-control "public,max-age=31536000,immutable" --only-show-errors; Check "upload app files"
aws s3 cp $web "s3://$site" --recursive --exclude "_expo/*" --exclude "assets/*" --cache-control "no-cache" --only-show-errors; Check "upload page"
Remove-Item -Recurse -Force $web
aws cloudfront create-invalidation --distribution-id $cdn --paths "/index.html" "/" --query "Invalidation.Status" --output text; Check "refresh"
Write-Host "LIVE: $address"
