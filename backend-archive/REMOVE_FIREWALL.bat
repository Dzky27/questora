@echo off
setlocal EnableExtensions
chcp 65001 >nul
title QUESTORA - Hapus Aturan Firewall
net session >nul 2>&1
if errorlevel 1 (
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
netsh advfirewall firewall delete rule name="QUESTORA Node.js"
netsh advfirewall firewall delete rule name="QUESTORA TCP 8000-8010"
echo.
echo  Aturan firewall QUESTORA dihapus.
pause
