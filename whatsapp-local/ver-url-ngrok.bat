@echo off
echo Checando URL do ngrok...
echo.
curl -s http://localhost:4040/api/tunnels | findstr "public_url"
echo.
pause
