"""Prepara HSTS no virtual host HTTPS do Geste; não ativa nem recarrega Nginx."""
import pathlib
import sys


def configurar(texto):
    if "listen 443 ssl;" not in texto or "server_name digitaltricks.com.br www.digitaltricks.com.br;" not in texto:
        raise ValueError("Esperado virtual host Geste com HTTPS configurado pelo Certbot")
    if "Strict-Transport-Security" in texto:
        raise ValueError("HSTS já existe; revisar configuração em vez de duplicar")
    ancora = "    client_max_body_size 10m;"
    if texto.count(ancora) != 1:
        raise ValueError("Configuração inesperada do virtual host")
    header = 'add_header Strict-Transport-Security "max-age=2592000" always;'
    texto = texto.replace(ancora, ancora + '\n\n    # HTTPS por 30 dias, sem impor regras aos outros subdomínios.\n    ' + header + '\n    proxy_hide_header Strict-Transport-Security;')
    # Nginx 1.24 não herda add_header quando o location define outro header.
    for cache in ['add_header Cache-Control "public, immutable";', 'add_header Cache-Control "no-cache";']:
        if texto.count(cache) != 1:
            raise ValueError("Location de cache diferente do esperado")
        texto = texto.replace(cache, cache + '\n        ' + header)
    return texto


if __name__ == "__main__":
    origem, destino = map(pathlib.Path, sys.argv[1:])
    with destino.open('x', encoding='utf-8', newline='\n') as arquivo:
        arquivo.write(configurar(origem.read_text(encoding='utf-8')))
