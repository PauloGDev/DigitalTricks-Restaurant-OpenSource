#!/usr/bin/env python3
"""Gera VAPID na VPS e grava no arquivo protegido, sem imprimir material de chave.

Uso: python3 configurar-push.py /opt/app/geste/geste.env
O chamador deve preservar backup do arquivo antes de executar.
"""
import base64
import os
from pathlib import Path
import subprocess
import sys
import tempfile


def configurar(path):
    path = Path(path).resolve(strict=True)
    texto = path.read_text(encoding="utf-8")
    atuais = dict(line.split("=", 1) for line in texto.splitlines()
                  if line.startswith("PUSH_") and "=" in line)
    publica = atuais.get("PUSH_PUBLIC_KEY", "").strip().strip('"\'')
    privada = atuais.get("PUSH_PRIVATE_KEY", "").strip().strip('"\'')
    if bool(publica) != bool(privada):
        raise RuntimeError("Configuração VAPID parcial; não substituir chaves existentes.")
    if not publica:
        def openssl(args, entrada=None):
            return subprocess.run(["openssl", *args], input=entrada, capture_output=True, check=True).stdout
        pem = openssl(["ecparam", "-name", "prime256v1", "-genkey", "-noout"])
        der_privada = openssl(["pkcs8", "-topk8", "-nocrypt", "-outform", "DER"], pem)
        der_publica = openssl(["pkey", "-pubout", "-outform", "DER"], pem)
        raw = der_publica[-65:]
        if len(raw) != 65 or raw[0] != 4:
            raise RuntimeError("Formato de chave pública inesperado.")
        publica = base64.urlsafe_b64encode(raw).decode().rstrip("=")
        privada = base64.urlsafe_b64encode(der_privada).decode().rstrip("=")
    substituidas = {"PUSH_ENABLED", "PUSH_PUBLIC_KEY", "PUSH_PRIVATE_KEY", "PUSH_SUBJECT"}
    linhas = [line for line in texto.splitlines() if line.split("=", 1)[0] not in substituidas]
    linhas.extend(["PUSH_ENABLED=true", "PUSH_PUBLIC_KEY=" + publica,
                   "PUSH_PRIVATE_KEY=" + privada, "PUSH_SUBJECT=https://www.digitaltricks.com.br"])
    fd, nome = tempfile.mkstemp(prefix=".geste-push-", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as stream:
            stream.write("\n".join(linhas) + "\n")
        os.chmod(nome, 0o600)
        stat = path.stat()
        os.chown(nome, stat.st_uid, stat.st_gid)
        os.replace(nome, path)
    finally:
        if os.path.exists(nome):
            os.unlink(nome)
    print("VAPID configurado; chaves preservadas no arquivo protegido.")


if __name__ == "__main__":
    configurar(sys.argv[1])
