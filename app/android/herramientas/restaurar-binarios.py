#!/usr/bin/env python3
# VideoTrack - Restaurador de archivos binarios del proyecto Android.
# El repositorio guarda los binarios (iconos PNG, splash y gradle-wrapper.jar)
# codificados en base64 dentro de herramientas/binarios/parte-*.json, con
# verificacion SHA-256 por archivo. Este script los escribe en su lugar.
#
# Uso (una sola vez, tras clonar el repo y antes de compilar):
#   python3 app/android/herramientas/restaurar-binarios.py
#
# Con destino personalizado (por ejemplo para probar):
#   python3 app/android/herramientas/restaurar-binarios.py /tmp/prueba
import base64, hashlib, json, sys
from pathlib import Path

BASE = Path(__file__).resolve().parent          # .../app/android/herramientas
ANDROID = BASE.parent                            # .../app/android
DEST = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ANDROID

partes = sorted((BASE / "binarios").glob("parte-*.json"))
if not partes:
    sys.exit("ERROR: no se encontro herramientas/binarios/parte-*.json")

total = 0
for parte in partes:
    for rel, info in json.loads(parte.read_text(encoding="utf-8")).items():
        data = base64.b64decode("".join(info["b64"]))
        if hashlib.sha256(data).hexdigest() != info["sha256"]:
            sys.exit(f"ERROR: sha256 no coincide para {rel} (parte {parte.name} corrupta)")
        destino = DEST / rel
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(data)
        total += 1
print(f"OK - {total} archivos binarios restaurados en {DEST}")
