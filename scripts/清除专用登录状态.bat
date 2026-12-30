@echo off
chcp 65001 >nul
cd /d "%~dp0.." || exit /b 1
node scripts\cleanup.mjs login
pause
