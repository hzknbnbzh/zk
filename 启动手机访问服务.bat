@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 轻舟刷题 - 手机访问服务

where python >nul 2>nul
if %errorlevel%==0 (
    python server.py
    goto end
)

where py >nul 2>nul
if %errorlevel%==0 (
    py -3 server.py
    goto end
)

echo 未检测到 Python，请先安装 Python 3，或直接用浏览器打开 dist\轻舟刷题-单文件离线版.html
pause

:end
