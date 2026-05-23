param(
  [string]$ApiBaseUrl = "http://localhost:8080/api",
  [string]$InstallDir = "D:\sjtu-crm\frontend",
  [ValidateSet("production", "development", "local")]
  [string]$Mode = "production",
  [switch]$SkipInstall,
  [switch]$UseExistingDist,
  [switch]$OpenAfterDeploy
)

$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$DistDir = Join-Path $ProjectRoot "dist"

function Assert-Command($Name, $InstallHint) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "$Name was not found. $InstallHint"
  }
}

if (-not $UseExistingDist) {
  Assert-Command "node" "Install Node.js 20+ or rerun with -UseExistingDist after copying a prepared dist folder."
  Assert-Command "npm" "Install Node.js 20+ or rerun with -UseExistingDist after copying a prepared dist folder."

  Push-Location $ProjectRoot
  try {
    if (-not $SkipInstall) {
      if (Test-Path (Join-Path $ProjectRoot "package-lock.json")) {
        npm ci
      } else {
        npm install
      }
      if ($LASTEXITCODE -ne 0) {
        throw "npm install failed with exit code $LASTEXITCODE"
      }
    }

    $env:VITE_API_BASE_URL = $ApiBaseUrl
    $env:VITE_API_TIMEOUT = "15000"

    npm run type-check
    if ($LASTEXITCODE -ne 0) {
      throw "type-check failed with exit code $LASTEXITCODE"
    }

    npx vite build --mode $Mode
    if ($LASTEXITCODE -ne 0) {
      throw "vite build failed with exit code $LASTEXITCODE"
    }
  } finally {
    Pop-Location
  }
}

if (-not (Test-Path $DistDir)) {
  throw "dist folder was not found at $DistDir. Build first or remove -UseExistingDist."
}

$FullInstallDir = [System.IO.Path]::GetFullPath($InstallDir)
if ($FullInstallDir -match "^[A-Za-z]:\\?$") {
  throw "InstallDir must not be a drive root: $FullInstallDir"
}

New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
Get-ChildItem -Path $InstallDir -Force | Remove-Item -Recurse -Force
Copy-Item -Path (Join-Path $DistDir "*") -Destination $InstallDir -Recurse -Force

$WebConfig = @"
<?xml version="1.0" encoding="UTF-8"?>
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <rule name="SPA fallback" stopProcessing="true">
          <match url=".*" />
          <conditions logicalGrouping="MatchAll">
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
            <add input="{REQUEST_FILENAME}" matchType="IsDirectory" negate="true" />
          </conditions>
          <action type="Rewrite" url="/index.html" />
        </rule>
      </rules>
    </rewrite>
    <staticContent>
      <remove fileExtension=".json" />
      <mimeMap fileExtension=".json" mimeType="application/json" />
      <remove fileExtension=".svg" />
      <mimeMap fileExtension=".svg" mimeType="image/svg+xml" />
    </staticContent>
  </system.webServer>
</configuration>
"@

Set-Content -Path (Join-Path $InstallDir "web.config") -Value $WebConfig -Encoding UTF8

Write-Host "Frontend deployed to: $InstallDir"
Write-Host "API base URL embedded in build: $ApiBaseUrl"
Write-Host "Point IIS, Nginx, Apache, or another static server to this folder."

if ($OpenAfterDeploy) {
  Start-Process $InstallDir
}
