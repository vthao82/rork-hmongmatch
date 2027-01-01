param()
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
function Invoke-ReleaseStep([string]$Program, [string[]]$Arguments) {
  & $Program @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$Program failed. Stopping the website release." }
}
if ((git branch --show-current) -ne "main") { throw "Run the website release from main." }
Invoke-ReleaseStep git @("diff", "--quiet", "HEAD", "--")
Invoke-ReleaseStep git @("pull", "--ff-only", "origin", "main")
Invoke-ReleaseStep bun @("install", "--frozen-lockfile")
$started = [DateTime]::UtcNow
Invoke-ReleaseStep npx @("expo", "export", "--platform", "web")
if (!(Test-Path "dist/index.html") -or (Get-Item "dist/index.html").LastWriteTimeUtc -lt $started) {
  throw "Website export did not produce a new index.html."
}
Set-Location ..
Write-Host "Hosting only. Firebase Functions and Firestore rules require separate releases."
Invoke-ReleaseStep firebase @("deploy", "--only", "hosting")
