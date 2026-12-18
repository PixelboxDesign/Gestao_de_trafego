import pystray
import subprocess
import webbrowser
import os
import signal
from PIL import Image, ImageDraw
from threading import Thread

# Processo do servidor
server_process = None

def criar_icone():
    """Cria um ícone verde simples"""
    width = 64
    height = 64
    image = Image.new('RGB', (width, height), (37, 211, 102))
    dc = ImageDraw.Draw(image)
    dc.rectangle([16, 16, 48, 48], fill='white')
    return image

def iniciar_servidor():
    """Inicia o servidor Node.js"""
    global server_process
    if server_process is None:
        server_process = subprocess.Popen(
            ['node', 'server.js'],
            cwd=os.path.dirname(os.path.abspath(__file__)),
            creationflags=subprocess.CREATE_NO_WINDOW
        )

def abrir_navegador(icon, item):
    """Abre o navegador"""
    webbrowser.open('http://localhost:8080')

def sair(icon, item):
    """Fecha tudo"""
    global server_process
    if server_process:
        os.kill(server_process.pid, signal.SIGTERM)
    icon.stop()

def main():
    # Inicia servidor em background
    Thread(target=iniciar_servidor, daemon=True).start()
    
    # Aguarda 3 segundos antes de abrir o navegador
    def abrir_navegador_automatico():
        import time
        time.sleep(3)
        webbrowser.open('http://localhost:8080')
    
    Thread(target=abrir_navegador_automatico, daemon=True).start()
    
    # Cria ícone na bandeja
    icon = pystray.Icon(
        'whatsapp-local',
        criar_icone(),
        'WhatsApp Local',
        menu=pystray.Menu(
            pystray.MenuItem('Abrir WhatsApp', abrir_navegador, default=True),
            pystray.MenuItem('Sair', sair)
        )
    )
    
    # Roda o ícone
    icon.run()

if __name__ == '__main__':
    main()
