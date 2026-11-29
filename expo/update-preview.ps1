param([string]$Message = "Preview update", [string]$Channel = "preview")
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
git pull origin main
bun install
$env:EAS_SKIP_AUTO_FINGERPRINT = "1"
node node_modules/expo/bin/cli export --platform android --no-bytecode --clear
eas update --skip-bundler --channel $Channel --platform android --message $Message
