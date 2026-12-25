#!/usr/bin/env python3
"""Prepara un render del avatar para el sitio.

Crea assets/videos/NOMBRE.mp4 (H.264, yuv420p, faststart, sin audio, sin
metadatos, máximo 720 px de alto) y su portada assets/videos/NOMBRE.webp.

Uso:
    python3 scripts/preparar_video.py render.mp4
    python3 scripts/preparar_video.py render.mp4 --nombre frase1-referencia
    python3 scripts/preparar_video.py render.mp4 --alto-util 720   # quita el texto de abajo

Necesita ffmpeg. Para la portada usa el codificador WebP de ffmpeg, cwebp o
Pillow, el primero que encuentre.
"""
import argparse
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

DESTINO = Path(__file__).resolve().parent.parent / "assets" / "videos"
ALTO_MAXIMO = 720


def nombre_web(texto):
    """'Frase 1 señas' -> 'frase-1-senas': sin tildes ni espacios en la dirección."""
    ascii_ = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", ascii_.lower()).strip("-")


def ejecutar(*orden):
    proceso = subprocess.run([str(x) for x in orden], capture_output=True, text=True)
    if proceso.returncode:
        sys.exit(f"Error en {Path(str(orden[0])).name}:\n{proceso.stderr.strip()}")
    return proceso.stdout


def convertir(ffmpeg, entrada, salida, alto_util):
    recorte = f"crop=iw:'min({alto_util},ih)':0:0," if alto_util else ""
    ejecutar(
        ffmpeg, "-v", "error", "-y", "-i", entrada,
        "-map", "0:v:0", "-an", "-map_metadata", "-1", "-map_chapters", "-1",
        "-vf", f"{recorte}scale=-2:'min({ALTO_MAXIMO},trunc(ih/2)*2)',setsar=1",
        "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", salida,
    )


def crear_portada(ffmpeg, video, salida, segundo, temporal):
    png = temporal / "portada.png"
    ejecutar(ffmpeg, "-v", "error", "-y", "-ss", segundo, "-i", video, "-frames:v", "1", png)
    if not png.exists():
        sys.exit(f"No hay ningún cuadro en el segundo {segundo}. Usa un valor menor en --portada.")
    if "libwebp" in ejecutar(ffmpeg, "-v", "error", "-hide_banner", "-encoders"):
        ejecutar(ffmpeg, "-v", "error", "-y", "-i", png, "-c:v", "libwebp", "-quality", "80", salida)
    elif shutil.which("cwebp"):
        ejecutar("cwebp", "-quiet", "-q", "80", png, "-o", salida)
    else:
        try:
            from PIL import Image
        except ImportError:
            sys.exit("Falta una herramienta para crear la portada .webp. Instala una:\n"
                     "    brew install webp\n    python3 -m pip install Pillow")
        with Image.open(png) as imagen:
            imagen.convert("RGB").save(salida, "WEBP", quality=80)


def main():
    opciones = argparse.ArgumentParser(description="Prepara un render del avatar para el sitio.")
    opciones.add_argument("video", type=Path, help="video de entrada")
    opciones.add_argument("--nombre", help="nombre de salida, sin extensión (por defecto, el del video)")
    opciones.add_argument("--portada", type=float, default=0, metavar="SEGUNDO", help="cuadro que se usa de portada (por defecto, el primero)")
    opciones.add_argument("--alto-util", type=int, metavar="PIXELES", help="conserva solo esa altura desde arriba, para quitar un texto incrustado abajo")
    opciones.add_argument("--reemplazar", action="store_true", help="sobrescribe si ya existe")
    args = opciones.parse_args()

    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        sys.exit("Falta ffmpeg. En macOS se instala con: brew install ffmpeg")
    if not args.video.is_file():
        sys.exit(f"No existe el archivo {args.video}")
    if args.alto_util is not None and args.alto_util < 2:
        sys.exit("--alto-util debe ser un número positivo de píxeles.")
    nombre = nombre_web(args.nombre or args.video.stem)
    if not nombre:
        sys.exit("El nombre de salida quedó vacío. Indica uno con --nombre.")

    mp4, webp = DESTINO / f"{nombre}.mp4", DESTINO / f"{nombre}.webp"
    if (mp4.exists() or webp.exists()) and not args.reemplazar:
        sys.exit(f"Ya existe {nombre} en assets/videos/. Usa --reemplazar o elige otro --nombre.")
    DESTINO.mkdir(parents=True, exist_ok=True)

    # Se trabaja en una carpeta temporal: si algo falla, no queda un video a medias.
    with tempfile.TemporaryDirectory() as carpeta:
        temporal = Path(carpeta)
        convertir(ffmpeg, args.video, temporal / "video.mp4", args.alto_util)
        crear_portada(ffmpeg, temporal / "video.mp4", temporal / "portada.webp", args.portada, temporal)
        shutil.move(temporal / "video.mp4", mp4)
        shutil.move(temporal / "portada.webp", webp)

    print(f"Listo: assets/videos/{mp4.name} ({mp4.stat().st_size / 1e6:.1f} MB) y {webp.name}")
    print("Panel para data/videos.json:")
    print(f'    {{ "etiqueta": "Referencia", "archivo": "{mp4.name}" }}')
    print("Antes de publicar, revisa que sea un render del avatar y no una persona.")


if __name__ == "__main__":
    main()
