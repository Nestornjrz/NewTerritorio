# Territorio Nuevo · Los Manantiales

PWA para predicar por territorios (territorios nuevos de Los Manantiales): mapa de los 86 territorios con sus manzanas, registro de «No en casa» y tarjetas S-12-S para imprimir. JavaScript sin compilar (módulos ES), Leaflet, IndexedDB y service worker. Se publica en GitHub Pages: https://nestornjrz.github.io/NewTerritorio/ (rama `main`). El README tiene el detalle de cada parte.

## Cómo trabajamos

- Todo en español: textos de la app, comentarios, mensajes de commit y respuestas.
- **Antes de hacer commit, subir o publicar, preguntar.** Publicar = commit + push a `main` (GitHub Pages publica solo).
- Si Nestor dice «no cambies nada», solo recomendar. Cambiar únicamente lo que pidió; no tocar lo que ya funciona.
- Nestor prueba en su celular (343 px de ancho): después de publicar, que cierre y vuelva a abrir la app.
- No tocar el repositorio vecino `../ubicacion` («Territorio viejo»): es otra app, en el mismo sitio de GitHub Pages.
- **El repositorio es público: nunca subir datos de casas o personas.** Los archivos que exporta la app (`*-newTerr*`: territorio, respaldo y CSV) llevan direcciones y observaciones. No copiarlos al repositorio, ni sus datos a pruebas, ejemplos, fotos o commits: usar datos inventados.

## Mapa del código

- `index.html` → `js/app.js`: la sección «No en casa» y todos los diálogos. Es el archivo más grande (más de 2.000 líneas): buscar por nombre de función, no leerlo entero. Orden: estado y datos (`loadData`, `putPlaces`), listas (`render…`), modos y vistas (`setModo`, `switchView`), mapa (`showMap`), guardar una casa con GPS (`openPlaceDialog`, `startGps`, `savePlace`), visitas (`saveVisit`), ronda, casas repetidas, etiquetas, compartir y exportar (`shareFile`, `backup`), importar (`importFile`) y arranque (`bindEvents`, `init`).
- `js/territorios.js`: la sección «Territorios» (mapa, menú de números, «Ver casas») y la barra de abajo.
- `imprimir.html` → `js/imprimir.js`: las tarjetas para imprimir, en una página aparte.
- `js/data.js` (etiquetas, compartir, CSV, exportar e importar), `js/visitas.js` (historial, rondas, casas repetidas), `js/gps.js` (promedio de lecturas) y `js/perimetros.js` (en qué territorio cae un punto): lógica sin navegador, con pruebas en `tests/`.
- `js/map.js`: piezas comunes de Leaflet (fondos, pines, capas de contornos y manzanas).
- `js/db.js`: IndexedDB. `js/territorios-data.js`: cantidad de territorios y `CEDIDOS`; se edita a mano.
- `sw.js`: funcionamiento sin internet, partes del mapa guardadas y archivos recibidos desde WhatsApp.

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
- `node tools/antes-de-publicar.mjs` revisa pruebas, `VERSION`, `SHELL` y que no haya archivos exportados por la app. Corre solo como hook antes de cada `git commit`/`git push` (`.claude/settings.json`) y bloquea si algo falla.

## Herramientas

- Python: `python -m venv .venv` y `.venv/Scripts/pip install -r tools/requirements.txt` (shapely, Pillow).
- Manzanas: `.venv/Scripts/python tools/manzanas.py --prueba carpeta N…` para revisar; `.venv/Scripts/python tools/manzanas.py <lista completa>` para publicar (escribe `js/manzanas-data.js` y `tarjetas/`). Al publicar: actualizar `PUBLICADOS` en `tests/manzanas.test.mjs` y la lista del README, subir `VERSION`. En Windows, `PYTHONIOENCODING=utf8` para ver bien los acentos.
- Calles que faltan en OpenStreetMap: Nestor las dibuja en la capa «Calles que faltan» del mapa de My Maps; `tools/manzanas.py` las lee solo. El nombre de cada línea dice qué es: «Pasillo» (corte angosto), «Límite» (divide manzanas sin ser calle; línea negra fina en la tarjeta) o, si no, calle. Las divisiones sacadas de las tarjetas viejas están en `tools/divisiones.kml` (se suman a las de My Maps; si se importan a My Maps, borrarlas del archivo).
- Contornos: `node tools/actualizar-perimetros.mjs` (desde My Maps).
- Publicado: manzanas de los 86 territorios (`tools/manzanas.py $(seq 1 86)`). Las líneas de `divisiones.kml` solo cortan los territorios por donde pasan, para no cambiar las manzanas ni las esquinas de los vecinos. Para afinar más adelante en My Maps: 35, 83 y 86 (sin tarjeta vieja) y 23, 24, 70, 78, 82, 84 y 85 (solo calles de OpenStreetMap).

## Publicar

1. Pruebas y recorrido en el navegador.
2. Subir `VERSION` en `sw.js` (si cambió la app).
3. Commit en español y `git push origin main`.
4. Esperar a GitHub Pages: `gh api repos/Nestornjrz/NewTerritorio/pages/builds/latest` y confirmar `VERSION` con `curl https://nestornjrz.github.io/NewTerritorio/sw.js`.
