#!/usr/bin/env python3
"""Sirve el sitio en http://localhost:8000 para revisarlo antes de publicar.

`python -m http.server` no admite peticiones por rango y los videos no se
pueden adelantar ni sincronizar. Este servidor sí, igual que GitHub Pages.

Uso: python3 scripts/servidor_local.py [puerto] [carpeta]
"""
import os
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class ConRangos(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        rango = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
        ruta = self.translate_path(self.path)
        if not rango or not any(rango.groups()) or not os.path.isfile(ruta):
            return super().do_GET()
        total = os.path.getsize(ruta)
        inicio, fin = rango.groups()
        if inicio:
            desde, hasta = int(inicio), min(int(fin or total - 1), total - 1)
        else:
            desde, hasta = max(total - int(fin), 0), total - 1
        if desde > hasta:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{total}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(ruta))
        self.send_header("Content-Range", f"bytes {desde}-{hasta}/{total}")
        self.send_header("Content-Length", str(hasta - desde + 1))
        self.end_headers()
        with open(ruta, "rb") as archivo:
            archivo.seek(desde)
            try:
                self.wfile.write(archivo.read(hasta - desde + 1))
            except (BrokenPipeError, ConnectionResetError):
                pass


if __name__ == "__main__":
    puerto = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    carpeta = sys.argv[2] if len(sys.argv) > 2 else str(Path(__file__).resolve().parent.parent)
    servidor = ThreadingHTTPServer(("127.0.0.1", puerto), lambda *a: ConRangos(*a, directory=carpeta))
    print(f"Sitio en http://localhost:{puerto} (Ctrl+C para detener)")
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass
