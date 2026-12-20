@echo off
chcp 65001 >nul
setlocal
title 寿命五子棋
cd /d "%~dp0"
if not exist "runtime\node.exe" goto unpack
if not exist "dist\index.html" goto unpack
if not exist "server\start.mjs" goto unpack
set "HOST=127.0.0.1"
set "PORT=5173"
set "FIVE_DB=存档\five.sqlite"
echo 玩的时候请留着这个窗口。结束时关掉窗口就好。
"runtime\node.exe" "server\start.mjs" --open
if errorlevel 1 pause
exit /b
:unpack
echo 请先把整个压缩包解压到一个文件夹，再双击「启动游戏」。
pause
exit /b 1
