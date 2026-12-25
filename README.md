# Territorio Nuevo · Los Manantiales

App web instalable (PWA) para trabajar los **86 territorios nuevos** de Los Manantiales. Se empieza por el territorio: se elige en el mapa (o la app lo encuentra con el GPS) y después se guardan en el celular las casas «No en casa» mientras se recorre. La app funciona sin internet y permite compartir por WhatsApp.

Es una app aparte de [Ubicaciones de Territorio](https://github.com/Nestornjrz/ubicacion) (los 40 territorios anteriores): usa el mismo código, pero guarda sus datos por separado y no lee los archivos de esa app.

- Etiquetas fijas: **No en casa**, **No atiende**, **Quiere estudio**, y las que el usuario cree.
- Para guardar una ubicación hay dos pasos: primero se elige la etiqueta (un toque) y después se ve el mapa grande con la dirección y las observaciones. El GPS empieza a leer desde el primer paso.
- Las ubicaciones se agrupan por número de territorio.
- Se puede compartir como **mensaje** de WhatsApp (con un enlace de Google Maps por lugar) o como **archivo** para importar en la app de otra persona.
- Los datos se guardan solo en el celular (IndexedDB). No hay servidor.

## Secciones

La barra de abajo tiene dos botones, pero al principio solo se ve el primero (ver [Mostrar «No en casa»](#mostrar-no-en-casa)):

- **Territorios** (la primera): el mapa con los 86 territorios, a pantalla completa.
  - El botón de arriba (**Elegir territorio** o **Territorio 42**) abre el menú con los 86 números, como el de «No en casa». Muestra cuántos lugares tiene guardados cada uno.
  - Al tocar un territorio en el mapa o en el menú, se resalta en naranja y aparece una tarjeta compacta sobre el mapa, en una sola fila: el número y sus manzanas, **Trabajar** (o **Seguir**, si es el que ya se trabaja), **Ver todos los territorios** (el ícono del mapa: aleja el mapa para ver todo Los Manantiales), **Imprimir** (el ícono de la impresora) y la ✕, que la cierra para ver el mapa entero. En pantallas angostas el número aparece como «Terr. 42».
  - **Ver casas** (apagado al abrir la app) muestra los «No en casa» pendientes de todos los territorios guardados en el celular: de lejos, un número por territorio; de cerca, un punto por casa. Al tocar un punto se ven sus datos, un aviso si en el mapa cae en otro territorio, y el botón para ir a su territorio.
  - **Ver todo el territorio:** el botón del mapa debajo de «¿Dónde estoy?» (o tocar el número en la tarjeta) encuadra el territorio elegido para ver todas sus manzanas.
  - **¿Dónde estoy?** usa el GPS, marca tu posición y elige el territorio donde estás.
  - El territorio que se está trabajando se ve en azul fuerte.
  - Si todavía no se eligió un territorio, la app siempre abre aquí.
- **No en casa:** las ubicaciones del territorio elegido, con su lista, mapa y ajustes.

### Mostrar «No en casa»

Quien abre la app por primera vez ve solo **Territorios**, para aprender primero a usar el mapa. No aparecen el botón **No en casa**, ni **Trabajar**, ni **Ver casas**.

- **Mostrarla:** tocar 3 veces seguidas el botón **Territorios** de la barra de abajo, con 1 segundo como máximo entre un toque y el siguiente. La app avisa **Se activó «No en casa»** y queda guardado en ese celular.
- **Se muestra sola** a quien ya la usaba (tiene un territorio, su nombre o casas guardadas) y al recibir un archivo compartido desde WhatsApp en Android.
- **Ocultarla:** **Ajustes → Ocultar «No en casa»**. No se borra nada.
- En iPhone hay que hacerlo en la app ya instalada: lo que se guarda en Safari no pasa a la app de la pantalla de inicio.

### Tarjetas para imprimir

En la tarjeta de un territorio, el botón de la impresora abre la página [imprimir.html](imprimir.html) con ese territorio. Al pie del menú de los números, **Imprimir tarjetas de territorio** la abre con los 86. Arriba de la página se pueden elegir otros: `5`, `12-20`, `3, 7, 40-45`; vacío son todos.

Cada tarjeta lleva el número, un mapa de calles (OpenStreetMap) con el contorno del territorio en naranja, los territorios vecinos con su número, el norte, una escala y un código QR que abre el territorio en Google My Maps. Van de a pares en cada hoja A4, siempre el mismo par: 1 con 2, 3 con 4… hasta 85 con 86 (43 hojas). Si se elige uno, sale también su par. Cada tarjeta mide **15,5 × 9,5 cm** (con título y pie), con marcas de corte en las esquinas. Hay que imprimir en **tamaño real (escala 100 %)**, no «Ajustar a la página». En el celular conviene elegir **Guardar como PDF**.

- Hay que esperar a que diga **Listas para imprimir**: los mapas se cargan de a tres. Con los 86 tarda un rato y necesita internet; los mapas que ya se vieron quedan guardados en el celular.
- La fecha del contorno es la de la última vez que se corrió `tools/actualizar-perimetros.mjs`.
- Los territorios con manzanas revisadas (ver abajo) se imprimen con su tarjeta **S-12-S**, en lugar del mapa de calles.

### Manzanas y esquinas

Los 86 territorios tienen sus manzanas. En 25 de ellos (3, 17, 23, 24, 27, 35, 36, 53, 56, 60, 61, 62, 63, 67, 68, 70, 74, 78, 80, 81, 82, 83, 84, 85 y 86) se usaron las divisiones de las tarjetas viejas ([tools/divisiones.kml](tools/divisiones.kml)); algunos todavía se pueden afinar en My Maps: 35, 83 y 86 no tienen tarjeta vieja, y en 23, 24, 70, 78, 82, 84 y 85 solo están las calles de OpenStreetMap. Se ven en el mapa de **Territorios** al elegirlos y en los mapas de **No en casa**, con su número y, de cerca, las letras de las esquinas. Así se puede decir «Territorio 43, manzana 2, esquina b».

- **Números:** en zigzag desde el noroeste. La primera fila va de oeste a este, la siguiente vuelve de este a oeste, y así hacia el sur.
- **Esquinas:** a, b, c… en sentido horario, empezando por la esquina noroeste de cada manzana. Solo llevan letra las esquinas donde se cruzan calles.
- **Tarjeta S-12-S:** cada territorio con manzanas tiene su tarjeta dibujada en `tarjetas/terr-N.svg`.

Las manzanas se calculan con [tools/manzanas.py](tools/manzanas.py) (necesita Python con `pip install shapely`), que corta cada territorio por las calles de OpenStreetMap y por las de la capa «Calles que faltan» (ver abajo):

- `python tools/manzanas.py --prueba carpeta 32` deja la tarjeta, un KML y un JSON en `carpeta` para revisarlos, sin tocar la app.
- `python tools/manzanas.py $(seq 1 86)` publica los territorios (la lista actual: los 86): escribe [js/manzanas-data.js](js/manzanas-data.js) y las tarjetas. Pon siempre la lista completa de los revisados; los que no estén se quitan.
- `--kml archivo.kml` (junto con lo anterior) lee las calles que faltan de ese archivo en vez de bajar el mapa de My Maps.

Después de publicar, corre las pruebas (actualiza en `tests/manzanas.test.mjs` la lista de territorios con manzanas), sube `VERSION` en `sw.js` y publica.

OpenStreetMap no tiene todos los pasillos y calles internas, y algunas las tiene como senderos, que no cortan manzanas. Por eso cada territorio se revisa antes de publicarlo; las tarjetas de la app vieja ayudan a comparar (el territorio nuevo 1, por ejemplo, es la manzana 7 del territorio viejo 1).

#### Calles que faltan

Las calles y pasillos que no están en OpenStreetMap se dibujan en el mismo mapa de My Maps de los territorios, en una capa aparte:

1. En el mapa (en modo edición), **Agregar capa** y cambiarle el nombre a **Calles que faltan**.
2. Con esa capa elegida, **Dibujar una línea → Agregar línea o forma** y hacer clic a lo largo de la calle; doble clic para terminar.
3. Empezar y terminar la línea **en el medio de la calle** con la que se cruza. Si queda corta (hasta 25 m) se alarga sola hasta la calle; si se pasa un poco, se corta.
4. Nombre de la línea (opcional): si es una calle con nombre, ponerlo y sale en la tarjeta. Si es un pasillo, ponerle «Pasillo» y corta como un pasillo (más angosto). «Línea 1», «Sin título», etc. se toman como calle sin nombre. Si no es calle sino el límite entre dos manzanas (un terreno, un muro: las líneas negras o punteadas de las tarjetas viejas), ponerle «Límite»: divide las manzanas sin ocupar lugar y en la tarjeta sale como una línea negra fina.

La herramienta baja el mapa cada vez (tiene que seguir siendo público) y solo lee la capa cuyo nombre empieza con «Calles que faltan»; las demás capas no cambian las manzanas.

Además, [tools/divisiones.kml](tools/divisiones.kml) guarda las divisiones sacadas de las tarjetas de la app vieja (calles, pasillos y límites que OpenStreetMap no tiene), con el mismo formato de la capa. La herramienta las suma siempre a las de My Maps. Para afinarlas en My Maps: importar ese archivo en la capa «Calles que faltan», corregir allí y borrar del archivo las líneas importadas (si no, quedan dos veces). Después se vuelve a calcular el territorio con `--prueba` para revisarlo.

### Contornos de los territorios

Salen del mapa de Google My Maps [Territorio nuevo de Los Manantiales](https://www.google.com/maps/d/u/0/viewer?mid=18MYtisruoI3I8d7hBu72OA1J8UmKwGk) y se guardan en [js/perimetros-data.js](js/perimetros-data.js). En el mapa cada territorio se llama «Territorio nuevo N»; el polígono «Los manantiales» es el límite de la congregación.

Si corriges un territorio en My Maps (el mapa tiene que estar compartido como público), actualiza los contornos con `node tools/actualizar-perimetros.mjs`, corre las pruebas, sube `VERSION` en `sw.js` y publica. Si agregas territorios, sube también `CANTIDAD` en [js/territorios-data.js](js/territorios-data.js).

En los mapas de **No en casa** se ve el contorno del territorio elegido, resaltado, y el de los demás en gris. Al guardar un punto que cae fuera del contorno, la app avisa (se puede guardar igual).

Para marcar o desmarcar un territorio cedido, cambia la lista `CEDIDOS` en [js/territorios-data.js](js/territorios-data.js) y publica.

### Separada de la app anterior

Las dos apps pueden estar publicadas en `nestornjrz.github.io` e instaladas en el mismo celular. Para que no se mezclen, esta usa nombres propios para todo lo que se guarda en el celular:

- Base de datos `territorio-nuevo`.
- Preferencias con el prefijo `nt.`.
- Cachés `nt-shell-…`, `nt-tiles-…` y `nt-share-inbox`.
- Archivos compartidos con `app: "territorio-nuevo"`. Un archivo de la app anterior se rechaza con un aviso.

En el celular se distinguen por el ícono: esta tiene fondo verde con un mapa dividido en territorios y el pin naranja; la anterior, el pin sobre fondo azul. Los íconos se dibujan con `python tools/hacer-iconos.py icons` (necesita Pillow); después de cambiarlos, sube `VERSION` en `sw.js`.

## Dos modos: Recorrer y Visitar

Arriba de la sección «No en casa» se elige el modo de trabajo. El modo queda guardado y cambia el estilo de toda la sección, para que no haya dudas.

- **Recorrer territorio** (azul): se recorre el territorio y se guardan las casas con el botón grande **Guardar ubicación**.
  - **Hoy:** la lista y el mapa muestran solo lo que registraste hoy (las casas nuevas y las visitas que anotaste), lo último primero. Arriba, un resumen: «Hoy: 7 casas · No en casa 5 · No atiende 2».
  - **Ver todo el territorio:** el enlace de arriba abre todas las casas, con los filtros (**Atendidos**, **Ronda cerrada**, etiquetas). **Volver a hoy** regresa.
  - En este modo no se registran visitas desde la lista: eso es del modo **Visitar**.
- **Visitar No en casa** (marrón, con fondo crema): se sale a visitar los «No en casa» pendientes.
  - **Lista:** las casas aparecen de la más cercana a la más lejana, con la distancia. Se reordenan al caminar.
  - **Registrar:** tocar una casa (en la lista o en el mapa) abre directamente **Registrar visita**.
  - **Avance:** las casas visitadas hoy bajan a **Visitadas hoy** y una barra muestra cuántas faltan.
  - **Casa nueva:** el botón para guardar una ubicación queda chico (**Nueva**).

## Visitas a los «No en casa»

Cada «No en casa» guarda un historial de visitas. La primera visita es el propio registro.

- **Registrar visita** (en el modo **Visitar**, o en «Visitas» al editar una casa): se elige **Sigue no en casa**, **Atendió** o **Quiere estudio**, con un comentario opcional.
  - **Sigue no en casa:** la casa sigue pendiente.
  - **Atendió:** cierra el historial. La casa sale de la lista y se ve con el filtro **Atendidos**.
  - **Quiere estudio:** cierra el historial y la casa pasa a la etiqueta «Quiere estudio».
- Al guardar una casa nueva a menos de 20 m de una casa ya registrada (con cualquier etiqueta), la app avisa **Esta casa ya está registrada** y muestra hasta 3 casas cercanas, con la distancia.
  - **Es esta casa: anotar la visita:** no se crea otro punto; se anota en esa casa según la etiqueta elegida:
    - «No en casa» → visita **Sigue no en casa**.
    - «Quiere estudio» → visita **Quiere estudio**.
    - «No atiende» → visita **Atendió**, y la casa queda con la etiqueta «No atiende».
    - Otra etiqueta → se suma a la casa, sin visita (el botón dice **sumar la etiqueta**).
  - **Es otra casa: guardar nueva:** se crea otro punto.
  - Las casas que registraste tú mismo hoy no cuentan para esta pregunta (son las vecinas que vas marcando al recorrer).
- En **Ajustes → Casas repetidas** se revisan los pares de casas que están a menos de 20 m una de otra. Se pueden **unir** (queda la marcada primero, con todas las visitas) o marcar como **distintas**.
- Las visitas nunca se modifican ni se borran: al combinar archivos se suman. Eliminar una ubicación o unir dos casas deja una marca (baja) que viaja en el archivo, para que también se quite en los otros celulares.

### Ronda del territorio

Cuando el territorio se terminó de trabajar, el encargado va a **Ajustes → Ronda del territorio → Cerrar la ronda**. Los «No en casa» que siguen pendientes pasan al historial con el estado **Ronda cerrada**: ya no aparecen para visitar y en **Ver todo el territorio** se ven solo con el filtro **Ronda cerrada**.

En la ronda siguiente, si se vuelve a registrar «No en casa» en una de esas casas, la app avisa **Esta casa ya está registrada**. Con **Es esta casa**, la casa vuelve a estar pendiente y conserva todo su historial.

El cierre se guarda como una visita más de cada casa, así que viaja en el archivo del territorio. Una visita registrada antes del cierre, en un celular que todavía no lo había recibido, no reabre la casa.

### Circuito con el encargado de territorios

1. Los publicadores registran los «No en casa» (modo **Recorrer territorio**) y envían el **archivo** del territorio al encargado.
2. El encargado importa los archivos: se combinan por id. Cada lugar lleva su número de territorio, así que los territorios no se mezclan. Importar dos veces el mismo archivo no duplica nada. Al terminar se ve todo junto: lo que ya estaba y lo que llegó. Si hay casas que en el mapa caen dentro de otro territorio (quien las marcó tenía elegido otro número), la app pregunta si las pasa a ese territorio. Si una casa del archivo está a menos de 20 m de otra que ya estaba, marcada por otra persona, la app pregunta **¿Es la misma casa?**: se pueden **combinar** (queda una, con las visitas de las dos) o marcar como **distintas**.
3. El encargado revisa **Casas repetidas** y envía el archivo del territorio a quienes van a hacer las visitas.
4. Ellos registran las visitas (modo **Visitar**) y devuelven el archivo al encargado, que lo vuelve a importar: se suman las visitas nuevas.
5. Cuando el territorio se termina, el encargado **cierra la ronda** y envía el archivo para que el cierre llegue a todos.

El archivo se llama, por ejemplo, `territorio-7-2026-12-20-Nestor-newTerr.txt`: el número de territorio, la fecha, quién lo envía y `newTerr`. El respaldo y el CSV llevan el mismo final. La app de los territorios viejos usa `oldTerr`, así no se confunden en WhatsApp.

El archivo siempre lleva el territorio completo, con las casas atendidas, el historial y las bajas, aunque haya un filtro elegido. El mensaje de WhatsApp sí respeta lo que se ve: en **Recorrer territorio** lleva solo lo de hoy (o, en **Ver todo el territorio**, lo que deja el filtro), sin las casas atendidas ni las de una ronda cerrada. En el modo **Visitar**, lleva solo las casas que faltan visitar.

El archivo está en la versión 3 (con los cierres de ronda). Todos deben tener la app actualizada: una app vieja no puede leer el archivo nuevo y pide actualizar.

## Publicar en GitHub Pages

1. Sube el código a la rama `main` del repositorio.
2. En GitHub, ve a **Settings → Pages**.
3. En *Source* elige **Deploy from a branch**, luego la rama **main** y la carpeta **/ (root)**. Guarda.
4. En uno o dos minutos la app queda disponible en `https://<usuario>.github.io/<repositorio>/`.

## Instalar en el celular

- **Android (Chrome):** abre el enlace y toca **Instalar** (también está arriba, en **Territorios**). Si no aparece, usa el menú ⋮ → *Agregar a la pantalla principal*.
- **iPhone (Safari):** abre el enlace, toca **Compartir** (si no lo ves, está dentro de los tres puntos •••) y luego **Agregar a inicio**. El botón **Instalar** de **Territorios** muestra esta ayuda.

## Recibir un archivo por WhatsApp

- **Android (app instalada):** en WhatsApp mantén presionado el archivo, toca **Compartir** y elige **Terr. Nuevo**. La app se abre e importa las ubicaciones.
- **iPhone:** en WhatsApp abre el archivo, toca Compartir → **Guardar en Archivos**. Luego, en la app: Ajustes → **Importar archivo**.

## Analizar en Excel o Power BI

En la app: **Ajustes → Exportar CSV**. Se genera `ubicaciones-AAAA-MM-DD-TuNombre-newTerr.csv` con todos los territorios: una fila por lugar y una columna **Sí/No** por cada etiqueta. También trae dirección, observaciones, estado de las visitas (Pendiente, Atendió, Quiere estudio, Ronda cerrada), cantidad de visitas, fecha de la última, historial, latitud, longitud, precisión, quién lo registró, fecha, enlace de Google Maps e ID. Los lugares eliminados no aparecen.

- Si el celular está en español con coma decimal, el archivo usa `;` entre columnas y coma decimal, que es lo que espera Excel en español.
- **Power BI:** Obtener datos → **Texto/CSV**. Marca `Latitud` y `Longitud` con la categoría de datos Latitud/Longitud para usar el mapa.
- Si combinas archivos de varias personas, quita los duplicados por la columna `ID`.

## Publicar una versión nueva

Cada vez que cambies archivos de la app, sube el número de `VERSION` en [sw.js](sw.js), por ejemplo de `v1` a `v2`. Así los celulares descargan la versión nueva. La app avisa con un botón **Actualizar**.

Si agregas un archivo nuevo (JS, CSS o un ícono), agrégalo también a la lista `SHELL` en `sw.js`.

`node tools/antes-de-publicar.mjs` revisa las dos cosas y corre las pruebas. Con Claude Code corre solo antes de cada `git commit` o `git push` (hook en [.claude/settings.json](.claude/settings.json)) y no deja publicar si algo falla. Las indicaciones para Claude están en [CLAUDE.md](CLAUDE.md).

## Probar en la computadora

```sh
python -m http.server 8000
# abrir http://localhost:8000
node --test tests/*.test.mjs
```

Recorrido automático en Chrome con el tamaño de un celular (Territorios, elegir territorio, mostrar «No en casa» con 3 toques, mapa, pantalla completa, ocultarla), con fotos de cada paso:

```sh
node tools/probar/recorrido.mjs carpeta-de-fotos --ancho 343 --territorio 42
```

Herramientas en Python (manzanas e íconos):

```sh
python -m venv .venv
.venv/Scripts/pip install -r tools/requirements.txt
.venv/Scripts/python tools/manzanas.py --prueba prueba 42
```

La vista satelital no carga en `localhost`: la clave de MapTiler solo acepta pedidos desde `nestornjrz.github.io`.

## Notas

- El GPS funciona sin internet. El mapa necesita conexión la primera vez; las zonas que ya se vieron quedan guardadas para usarlas sin conexión.
- Al marcar una ubicación, la app promedia las lecturas buenas del GPS (±15 m o menos). Con ±4 m o menos se guarda directo; entre 4 y 15 m, antes de guardar pide revisar el pin en el mapa (en satélite si hay internet).
- El mapa de **No en casa** tiene un botón de **pantalla completa** (debajo del + y −): esconde las barras y deja el mapa con el botón de guardar. Se sale con el mismo botón o con «atrás» en Android.
- Los mapas tienen tres fondos arriba a la derecha: **Calles**, **Satélite** y **Blanco** (sin imágenes, solo las divisiones; funciona sin internet). La elección vale para todos los mapas y se recuerda.
- La vista satelital es de MapTiler (plan gratis, cupo mensual). La clave está en [js/map.js](js/map.js) y en [cloud.maptiler.com](https://cloud.maptiler.com/account/keys/) está limitada al dominio del sitio. El consumo se ve en **Analytics**.
- En iPhone, Safari puede borrar los datos de una app que no se abre por varias semanas. Conviene compartir el territorio pronto o crear un respaldo (Ajustes → Crear respaldo).
- Leaflet 1.9.4 (`vendor/leaflet`) y qrcode-generator 1.4.4 (`vendor/qrcode`, licencia MIT) están incluidos para que funcionen sin conexión.
