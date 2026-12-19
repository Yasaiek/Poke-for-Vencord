@echo off
title Poke - build Vencord and restart Discord
cd /d "%~dp0..\.."
echo === Folder: %CD%
echo.
echo === Building Vencord (takes a moment)...
call pnpm build
if errorlevel 1 (
    echo.
    echo !!! BUILD FAILED - take a screenshot of this window
    pause
    exit /b 1
)
echo.
echo === Build OK. Closing Discord...
taskkill /F /IM Discord.exe >nul 2>&1
taskkill /F /IM DiscordPTB.exe >nul 2>&1
taskkill /F /IM DiscordCanary.exe >nul 2>&1
timeout /t 2 /nobreak >nul
echo === Starting Discord...
if exist "%LOCALAPPDATA%\Discord\Update.exe" (
    start "" "%LOCALAPPDATA%\Discord\Update.exe" --processStart Discord.exe
) else (
    echo Couldn't find Discord in %LOCALAPPDATA%\Discord - start it yourself.
)
echo.
echo === Done. In Discord: Settings - Vencord - Plugins - enable "Poke".
timeout /t 8
