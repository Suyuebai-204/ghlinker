@echo off
REM 一键真机 Live Reload 调试：Vite + adb reverse + debug 包安装启动
chcp 65001 >nul
cd /d "%~dp0"

node scripts\dev-android.mjs
if errorlevel 1 (
  echo.
  echo [dev:android] 调试启动失败，详见上方错误信息。
  exit /b 1
)
