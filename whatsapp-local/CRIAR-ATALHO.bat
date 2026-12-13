@echo off
title Criar Atalho - WhatsApp Local
color 0A

echo.
echo ========================================
echo   CRIAR ATALHO NA AREA DE TRABALHO
echo ========================================
echo.

REM Caminho do script VBScript temporário
set "vbsFile=%temp%\CreateShortcut.vbs"

REM Cria o script VBScript
echo Set oWS = WScript.CreateObject("WScript.Shell") > "%vbsFile%"
echo sLinkFile = oWS.SpecialFolders("Desktop") ^& "\WhatsApp Local.lnk" >> "%vbsFile%"
echo Set oLink = oWS.CreateShortcut(sLinkFile) >> "%vbsFile%"
echo oLink.TargetPath = "%~dp0INICIAR.bat" >> "%vbsFile%"
echo oLink.WorkingDirectory = "%~dp0" >> "%vbsFile%"
echo oLink.Description = "Inicia WhatsApp Local (porta 8080)" >> "%vbsFile%"
echo oLink.IconLocation = "%SystemRoot%\System32\shell32.dll,13" >> "%vbsFile%"
echo oLink.Save >> "%vbsFile%"

REM Executa o script
cscript //nologo "%vbsFile%"

REM Remove o arquivo temporário
del "%vbsFile%"

echo.
echo ========================================
echo   ATALHO CRIADO COM SUCESSO!
echo ========================================
echo.
echo Atalho criado na Area de Trabalho:
echo   "WhatsApp Local"
echo.
echo Como usar:
echo   1. Clique duplo no atalho
echo   2. Terminal abre e inicia servidor
echo   3. Navegador abre automaticamente
echo   4. Escaneie QR Code com WhatsApp
echo.
echo Pressione qualquer tecla para fechar...
pause >nul
