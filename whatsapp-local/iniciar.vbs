Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

' Muda para o diretório correto
WshShell.CurrentDirectory = "f:\Ferramenta disparo\whatsapp-local"

' Executa pythonw com bandeja.py
pythonPath = "C:\Program Files\Python311\pythonw.exe"
scriptPath = "bandeja.py"
comando = """" & pythonPath & """ """ & scriptPath & """"

WshShell.Run comando, 0, False
