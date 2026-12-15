# Territorio Nuevo · Los Manantiales

PWA para predicar por territorios (territorios nuevos de Los Manantiales): mapa de los 86 territorios con sus manzanas, registro de «No en casa» y tarjetas S-12-S para imprimir. JavaScript sin compilar (módulos ES), Leaflet, IndexedDB y service worker. Se publica en GitHub Pages: https://nestornjrz.github.io/NewTerritorio/ (rama `main`). El README tiene el detalle de cada parte.

## Cómo trabajamos

- Todo en español: textos de la app, comentarios, mensajes de commit y respuestas.
- **Antes de hacer commit, subir o publicar, preguntar.** Publicar = commit + push a `main` (GitHub Pages publica solo).
- Si Nestor dice «no cambies nada», solo recomendar. Cambiar únicamente lo que pidió; no tocar lo que ya funciona.
- Nestor prueba en su celular (343 px de ancho): después de publicar, que cierre y vuelva a abrir la app.
- No tocar el repositorio vecino `../ubicacion` («Territorio viejo»): es otra app, en el mismo sitio de GitHub Pages.

## Reglas que rompen la app si se olvidan

- **Subir `VERSION` en `sw.js` en cada publicación** que cambie archivos de la app; si no, los celulares no se actualizan.
- **Todo archivo nuevo de la app (`.html`, `js/`, `css/`) va en la lista `SHELL` de `sw.js`**, para que funcione sin internet.
- Aislamiento de la app vieja (mismo origen `nestornjrz.github.io`): base de datos `territorio-nuevo`, claves de `localStorage` con prefijo `nt.`, cachés `nt-*`, `APP_ID` `territorio-nuevo`. No cambiar esos nombres.
- La página está fija a la pantalla (`body { position: fixed; inset: 0 }`): así no desaparece la barra de abajo al actualizar.
- `js/perimetros-data.js` y `js/manzanas-data.js` (y `tarjetas/`) se generan con herramientas: no editarlos a mano.

## Probar

- Pruebas: `node --test tests/*.test.mjs` (deben pasar todas).
- En el navegador, tamaño celular: `node tools/probar/recorrido.mjs [carpeta]` (recorre la app, saca fotos y avisa errores). Para pruebas puntuales, `tools/probar/cdp.mjs` tiene `servidor()` y `abrirChrome()`.
- Mirar las fotos antes de decir que algo funciona.
- `node tools/antes-de-publicar.mjs` revisa pruebas, `VERSION` y `SHELL`. Corre solo como hook antes de cada `git commit`/`git push` (`.claude/settings.json`) y bloquea si algo falla.

## Herramientas

- Python: `python -m venv .venv` y `.venv/Scripts/pip install -r tools/requirements.txt` (shapely, Pillow).
- Manzanas: `.venv/Scripts/python tools/manzanas.py --prueba carpeta N…` para revisar; `.venv/Scripts/python tools/manzanas.py <lista completa>` para publicar (escribe `js/manzanas-data.js` y `tarjetas/`). Al publicar: actualizar `PUBLICADOS` en `tests/manzanas.test.mjs` y la lista del README, subir `VERSION`. En Windows, `PYTHONIOENCODING=utf8` para ver bien los acentos.
- Calles que faltan en OpenStreetMap: Nestor las dibuja en la capa «Calles que faltan» del mapa de My Maps; `tools/manzanas.py` las lee solo. El nombre de cada línea dice qué es: «Pasillo» (corte angosto), «Límite» (divide manzanas sin ser calle; línea negra fina en la tarjeta) o, si no, calle.
- Contornos: `node tools/actualizar-perimetros.mjs` (desde My Maps).
- Publicado: manzanas de 61 territorios (1 2 4 5 6 7 8 9 10 11 12 13 14 15 16 18 19 20 21 22 25 26 28 29 30 31 32 33 34 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 54 55 57 58 59 64 65 66 69 71 72 73 75 76 77 79). Faltan 3, 17, 23, 24, 27, 35, 36, 53, 56, 60, 61, 62, 63, 67, 68, 70, 74, 78, 80, 81, 82, 83, 84, 85 y 86 (esperan las calles que faltan).

## Publicar

1. Pruebas y recorrido en el navegador.
2. Subir `VERSION` en `sw.js` (si cambió la app).
3. Commit en español y `git push origin main`.
4. Esperar a GitHub Pages: `gh api repos/Nestornjrz/NewTerritorio/pages/builds/latest` y confirmar `VERSION` con `curl https://nestornjrz.github.io/NewTerritorio/sw.js`.
