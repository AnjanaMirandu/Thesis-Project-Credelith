@echo off
cd /d "%~dp0"
node tools\start-credelith.cjs
if errorlevel 1 pause
