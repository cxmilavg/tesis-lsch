# Sitio de la tesis

Página estática en español, sin compilación. Los textos están en `index.html`; las cifras, los videos y la bitácora, en `data/`.

## Ver el sitio en tu computador

```bash
python3 scripts/servidor_local.py
```

Abre http://localhost:8000. No sirve abrir `index.html` con doble clic, ni `python -m http.server`: con ese servidor los videos no se pueden adelantar.

## Publicar en GitHub Pages

1. Sube el contenido de esta carpeta a un repositorio público, incluido `.nojekyll`.
2. En **Settings > Pages**, elige `Deploy from a branch`, rama `main`, carpeta `/ (root)`.
3. El sitio queda en `usuario.github.io/repositorio/`.

Para mostrar los botones Código y Documento, escribe su enlace en `href`.

## Cambiar el título, la autoría o la fecha

Hazlo en tres partes de `index.html`: los datos del inicio del archivo (los leen buscadores y asistentes para citar), el encabezado y el pie.

## Agregar un video

Usa renders del avatar. No publiques videos ni fotos de informantes sin su autorización, ni sus identificadores.

1. Prepara el archivo. El script crea el `.mp4` y su portada `.webp` en `assets/videos/`:

   ```bash
   python3 scripts/preparar_video.py render.mp4 --nombre frase1-referencia
   ```

   Si el render trae la frase escrita debajo del avatar, agrega `--alto-util 720` para dejar solo el avatar.

2. Suma un bloque a la lista `comparaciones` de `data/videos.json`, separado por una coma del anterior:

   ```json
   {
     "id": "frase1",
     "seccion": "ajuste",
     "titulo": "Nombre de la pestaña",
     "frase": "Frase en español",
     "glosas": ["GLOSA1", "GLOSA2"],
     "pie": "Qué hay que mirar.",
     "paneles": [
       { "etiqueta": "Referencia", "archivo": "frase1-referencia.mp4" },
       { "etiqueta": "Publicado", "archivo": "frase1-publicado.mp4" },
       { "etiqueta": "Ajustado B", "archivo": "frase1-b.mp4" }
     ]
   }
   ```

- `seccion`: `video` (el principal), `signspark`, `poses`, `ajuste`, `olvido`, `mejoras`, `modos`, `texto` (frases en español, dentro de Modos), `glosas` o `limites`.
- De 2 a 4 paneles. Con uno solo, la frase y las glosas quedan a la izquierda y el video a la derecha: es lo indicado para el video principal.
- Varios bloques con la misma `seccion` se muestran en pestañas.
- `frase`, `glosas` y `pie` son opcionales. Sin portada `.webp`, se ve el primer cuadro.

## Actualizar una tabla

Cambia el `.csv` en `data/`. Usa punto decimal; el sitio muestra coma y marca solo el mejor valor. Si una celda lleva coma, va entre comillas. Desde Python:

```python
df.to_csv("data/lsch_test.csv", index=False, float_format="%.3f")
```

`lsch_test.csv` alimenta también el gráfico de barras: una fila nueva es una barra nueva. Los porcentajes del texto no se recalculan: revísalos en `index.html`.

## Sumar un avance a la bitácora

Agrega un bloque a `avances` en `data/bitacora.json`. El orden no importa: se ordena por fecha. Cada campo acepta un texto o una lista de textos.

```json
{
  "fecha": "2027-01-15",
  "titulo": "Título que diga el resultado",
  "resumen": "Una frase con lo más importante.",
  "que_se_hizo": "",
  "por_que": "",
  "que_resulto": "",
  "que_sigue": ""
}
```
