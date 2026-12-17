@echo off
setlocal EnableExtensions
chcp 65001 >nul
title QUESTORA - Izinkan Firewall
net session >nul 2>&1
if errorlevel 1 (
  echo  Meminta izin Administrator...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
set "NODEPATH="
for /f "delims=" %%n in ('where node 2^>nul') do if not defined NODEPATH set "NODEPATH=%%n"
if not defined NODEPATH (
  echo  Node.js tidak ditemukan. Pasang Node.js dulu dari https://nodejs.org
  pause
  exit /b 1
)
echo  Node.js: %NODEPATH%
netsh advfirewall firewall delete rule name="QUESTORA Node.js" >nul 2>&1
netsh advfirewall firewall delete rule name="QUESTORA TCP 8000-8010" >nul 2>&1
netsh advfirewall firewall add rule name="QUESTORA Node.js" dir=in action=allow program="%NODEPATH%" profile=private enable=yes
netsh advfirewall firewall add rule name="QUESTORA TCP 8000-8010" dir=in action=allow protocol=TCP localport=8000-8010 profile=private enable=yes
echo.
echo  Selesai. Aturan hanya berlaku untuk jaringan berprofil "Private".
echo  Pastikan Wi-Fi yang dipakai diset sebagai "Private network" ^(Settings - Network ^& Internet - Wi-Fi - properti jaringan^).
echo  Untuk menghapus aturan ini: jalankan REMOVE_FIREWALL.bat.
echo.
pause
