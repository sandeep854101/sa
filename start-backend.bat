@echo off
cd server
echo Installing dependencies...
call npm install
echo.
echo Starting backend server...
node server.js
pause
