@echo off
setlocal EnableExtensions
chcp 65001 >nul
title QUESTORA - Server
cd /d "%~dp0"
echo.
echo  ============================================
echo    QUESTORA - Play Smart. Race Further.
echo  ============================================
echo.

where node >nul 2>nul
if errorlevel 1 goto :nonode
for /f "delims=" %%v in ('node -v') do set "NODEV=%%v"
echo  Node.js terdeteksi: %NODEV%

if not exist "node_modules\express\package.json" goto :nodeps
if not exist "node_modules\socket.io\package.json" goto :nodeps
goto :run

:nodeps
echo.
echo  Komponen pendukung belum lengkap. Mencoba menginstal ^(butuh internet, sekali saja^)...
call npm install --omit=dev
if errorlevel 1 (
  echo.
  echo  GAGAL menginstal komponen. Periksa koneksi internet lalu jalankan file ini lagi,
  echo  atau salin ulang folder QUESTORA lengkap dengan folder node_modules.
  echo.
  pause
  exit /b 1
)

:run
echo.
echo  Menjalankan server. Peramban akan terbuka otomatis.
echo  Biarkan jendela ini TETAP TERBUKA selama kegiatan. Tutup jendela ini untuk berhenti.
echo  Jika port 8000 terpakai, QUESTORA otomatis memakai port berikutnya (lihat alamat di bawah).
echo.
node server.js --open
set "CODE=%errorlevel%"
echo.
if not "%CODE%"=="0" (
  echo  Server berhenti dengan kode %CODE%.
  echo  - Jika ada pesan "port terpakai": tutup program lain yang memakai port 8000-8010.
  echo  - Jika siswa tidak bisa membuka alamat: jalankan ALLOW_FIREWALL.bat ^(klik kanan - Run as administrator^).
) else (
  echo  Server berhenti.
)
echo.
pause
exit /b %CODE%

:nonode
echo  Node.js BELUM terpasang di komputer ini.
echo.
echo  1. Unduh Node.js versi LTS di https://nodejs.org ^(tombol hijau "LTS"^).
echo  2. Pasang dengan pilihan bawaan ^(Next - Next - Finish^).
echo  3. Jalankan START_QUESTORA.bat lagi.
echo.
start "" https://nodejs.org
pause
exit /b 1
