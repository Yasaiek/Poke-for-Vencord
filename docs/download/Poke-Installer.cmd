@echo off
setlocal
title Poke - installer for Vencord
set "POKE_DIR=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=[IO.File]::ReadAllText('%~f0'); iex $s.Substring($s.LastIndexOf('#__PS' + '__') + 7)"
echo.
pause
exit /b
#__PS__
# ===================================================================================================
# Poke installer. Installs ONLY the Poke plugin into Vencord built from source.
# Your other plugins in src\userplugins are never touched: files are copied only into
# src\userplugins\pokes, with robocopy without /MIR or /PURGE, so nothing is ever deleted.
# ===================================================================================================
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$REPO = 'Yasaiek/Poke-for-Vencord'
$RAW = "https://raw.githubusercontent.com/$REPO/main/plugin"

function Info($t) { Write-Host "   $t" }
function Step($t) { Write-Host ""; Write-Host "== $t" -ForegroundColor Cyan }
function Has($cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
function IsVencord($p) {
    if (-not $p) { return $false }
    $j = Join-Path $p 'package.json'
    (Test-Path $j) -and ((Get-Content $j -Raw) -match '"name":\s*"vencord"')
}

function Install-Vencord {
    Step "Installing Vencord from source"
    foreach ($c in 'git', 'node') { if (-not (Has $c)) { throw "'$c' is missing. Install it (winget install Git.Git / OpenJS.NodeJS.LTS) and run the installer again." } }
    if (-not (Has 'pnpm')) { Info "Installing pnpm..."; & npm i -g pnpm; if ($LASTEXITCODE) { throw "Could not install pnpm." } }
    $dir = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Vencord'
    if (Test-Path $dir) { throw "$dir already exists but isn't Vencord. Remove it or enter another path." }
    & git clone https://github.com/Vendicated/Vencord $dir
    if ($LASTEXITCODE) { throw "git clone failed." }
    Push-Location $dir
    try { & pnpm install --frozen-lockfile; if ($LASTEXITCODE) { throw "pnpm install failed." } } finally { Pop-Location }
    $script:newVencord = $true
    return $dir
}

try {
    Write-Host "Poke - installer for Vencord" -ForegroundColor Yellow
    Info "Installs only the Poke plugin. Your other plugins stay untouched."
    $script:newVencord = $false

    # ---------------------------------------------------------------- 1. Vencord
    Step "Looking for Vencord (built from source)"
    $docs = [Environment]::GetFolderPath('MyDocuments')
    $candidates = @(
        (Join-Path $docs 'Vencord'), "$env:USERPROFILE\Documents\Vencord", "$env:USERPROFILE\Vencord",
        "$env:USERPROFILE\Desktop\Vencord", "$env:USERPROFILE\Downloads\Vencord", "$env:USERPROFILE\source\repos\Vencord",
        "$env:USERPROFILE\Desktop\Vencord-main", "C:\Vencord"
    )
    $vencord = $candidates | Where-Object { IsVencord $_ } | Select-Object -First 1
    if ($env:POKE_VENCORD) { $vencord = $env:POKE_VENCORD }   # for tests / unusual locations
    if ($vencord) { Info "Found: $vencord" }
    else {
        Info "Couldn't find Vencord built from source in the usual places."
        $p = Read-Host "   Paste the path to your Vencord folder (or press Enter to install Vencord into Documents)"
        if ($p) {
            $p = $p.Trim().Trim('"')
            if (-not (IsVencord $p)) { throw "That isn't a Vencord source folder: $p" }
            $vencord = $p
        } else { $vencord = Install-Vencord }
    }
    if (-not (Has 'pnpm')) { throw "pnpm is missing (npm i -g pnpm)." }

    # ---------------------------------------------------------------- 2. download the plugin
    Step "Downloading the plugin"
    $tmp = Join-Path $env:TEMP ("poke-" + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory $tmp | Out-Null
    $source = $null
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $m = Invoke-RestMethod "$RAW/manifest.json?t=$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())"
        foreach ($f in $m.files) {
            if ($f -match '\.\.|^[\\/]|:') { throw "Suspicious path in the manifest: $f" }
            $dst = Join-Path $tmp $f
            New-Item -ItemType Directory -Force (Split-Path $dst) | Out-Null
            Invoke-WebRequest -UseBasicParsing "$RAW/pokes/$f" -OutFile $dst
        }
        $source = $tmp
        Info "Downloaded version $($m.version) from GitHub ($($m.files.Count) files)."
    } catch {
        $zip = Join-Path $env:POKE_DIR 'Poke-plugin.zip'
        if (-not (Test-Path $zip)) { throw "Couldn't download from GitHub ($($_.Exception.Message)) and there's no Poke-plugin.zip next to the installer." }
        Info "GitHub didn't answer, using Poke-plugin.zip next to the installer."
        Expand-Archive $zip $tmp -Force
        $source = Join-Path $tmp 'pokes'
    }

    # ---------------------------------------------------------------- 3. copy (never deletes anything)
    $up = Join-Path $vencord 'src\userplugins'
    $dst = Join-Path $up 'pokes'
    Step "Installing into $dst"
    New-Item -ItemType Directory -Force $dst | Out-Null
    # versions up to 1.3.0 lived in "zaczepki" - move that old copy of OUR plugin out of Vencord (to a backup in TEMP),
# otherwise Vencord would build the plugin twice. Only if it really is this plugin (Zaczepki/Poke); anything else is left alone.
$old = Join-Path $up 'zaczepki'
if ((Test-Path (Join-Path $old 'index.tsx')) -and ((Get-Content (Join-Path $old 'index.tsx') -Raw) -match 'name:\s*"(Zaczepki|Poke)"')) {
    $bak = Join-Path $env:TEMP ("poke-old-" + (Get-Date -Format 'yyyyMMdd-HHmmss'))
    Move-Item $old $bak
    Info "Moved the old plugin folder (zaczepki) to $bak - the plugin now lives in 'pokes'."
}
$others = Get-ChildItem $up -Directory | Where-Object { $_.Name -ne 'pokes' } | ForEach-Object Name
    if ($others) { Info ("Your other plugins (left as they are): " + ($others -join ', ')) }
    & robocopy $source $dst /E /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Copying the files failed (robocopy $LASTEXITCODE)." }
    Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
    Info "Copied."

    # ---------------------------------------------------------------- 4. build
    Step "Building Vencord (pnpm build)"
    Push-Location $vencord
    try { & pnpm build; if ($LASTEXITCODE) { throw "pnpm build failed - take a screenshot of this window." } } finally { Pop-Location }

    if ($script:newVencord) {
        Step "Hooking Vencord into Discord (pnpm inject)"
        Push-Location $vencord
        try { & pnpm inject } finally { Pop-Location }
    }

    # ---------------------------------------------------------------- 5. restart Discord
    Step "Restarting Discord"
    $r = if ($env:POKE_NO_PROMPTS) { 'n' } else { Read-Host "   Restart Discord now? (Y/n)" }
    if ($r -notmatch '^[nN]') {
        foreach ($p in 'Discord', 'DiscordPTB', 'DiscordCanary') { Stop-Process -Name $p -Force -ErrorAction SilentlyContinue }
        Start-Sleep -Seconds 2
        $upd = Join-Path $env:LOCALAPPDATA 'Discord\Update.exe'
        if (Test-Path $upd) { Start-Process $upd -ArgumentList '--processStart', 'Discord.exe' } else { Info "Couldn't find Discord - start it yourself." }
    }

    Write-Host ""
    Write-Host "Done! In Discord: Settings -> Vencord -> Plugins -> enable Poke (it is on by default)." -ForegroundColor Green
    Info "New versions are downloaded by the plugin itself (plugin settings -> Automatic updates)."
} catch {
    Write-Host ""
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
}
