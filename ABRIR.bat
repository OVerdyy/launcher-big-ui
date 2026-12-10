@echo off
cd /d "%~dp0"
if not exist node_modules\electron (
  echo Instalando o Electron (so na primeira vez)...
  call npm install
)
call npm start
