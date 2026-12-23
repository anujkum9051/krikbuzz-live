@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -STA -File "%~dp0Configure-Cloud.ps1" -SelfTest
if errorlevel 1 (
 pause
 exit /b 1
)
powershell.exe -NoProfile -STA -WindowStyle Hidden -File "%~dp0Configure-Cloud.ps1"
