@echo off
title HDB Insights server
cd /d "%~dp0"
if not exist node_modules call npm install
if not exist dist call npm run build
echo Starting HDB Insights... keep this window open while you use the site.
start "" http://127.0.0.1:8787
npm start
pause
