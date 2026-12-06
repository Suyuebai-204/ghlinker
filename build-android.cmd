@echo off
REM 一键打包正式版：cap sync -> assembleRelease -> apksigner 签名 -> verify
chcp 65001 >nul
cd /d "%~dp0"

node scripts\build-android.mjs
if errorlevel 1 (
  echo.
  echo [build:android] 打包失败，详见上方错误信息。
  exit /b 1
)
