@echo off
setlocal
cd /d "%~dp0"
set "HOST=127.0.0.1"
set "PORT=18788"
set "PUBLIC_ORIGIN=http://127.0.0.1:18788"
set "DATA_DIR=%~dp0data"
set "HN_ADMIN_KEY_SHA256="
set "ANDROID_APK_PATH="
set "ANDROID_APK_VERSION="
set "ANDROID_APK_SHA256="
set "HN_ONLINE_DEMO=1"
node server.mjs
if errorlevel 1 pause
endlocal
