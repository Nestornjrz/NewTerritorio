---
name: manzanas
description: Recalcula las manzanas y las tarjetas S-12-S de los territorios con tools/manzanas.py - prueba, comparación con lo actual y pase a la app. Usar cuando Nestor dibujó calles en My Maps o pide corregir, revisar o afinar las manzanas de un territorio.
argument-hint: "[números de territorio]"
---

# Manzanas

Territorios pedidos: $ARGUMENTS (si está vacío, preguntar cuáles)

Usar Bash, desde la carpeta del repositorio. Si no existe `.venv`: `python -m venv .venv` y `.venv/Scripts/pip install -r tools/requirements.txt`.

## 1. Probar, sin tocar la app

```sh
PYTHONIOENCODING=utf8 .venv/Scripts/python tools/manzanas.py --prueba prueba 42 43
node .claude/skills/manzanas/comparar.mjs prueba 42 43
```

El segundo comando deja `prueba/comparar-N.png`: arriba la tarjeta actual, abajo la nueva. Mirar cada foto: que las manzanas sigan las calles, que no haya manzanas unidas ni pedazos sueltos y que los números y las letras se lean.

## 2. Si falta una calle o sobra un corte

- Nestor dibuja lo que falta en la capa «Calles que faltan» de My Maps; la herramienta la baja sola (el mapa tiene que ser público). El nombre de la línea dice qué es: «Pasillo» (corte angosto), «Límite» (divide manzanas sin ser calle; línea negra fina en la tarjeta) o, si no, calle.
- `tools/divisiones.kml` tiene las divisiones sacadas de las tarjetas viejas y se suma siempre. Sus líneas solo cortan los territorios por donde pasan, para no cambiar las manzanas ni las esquinas de los vecinos. Si se importan a My Maps, borrarlas del archivo; si no, quedan dos veces.

Mostrar el resultado a Nestor (cuántas manzanas había y cuántas quedan) y esperar su visto bueno. Si cambian los números o las letras, decirlo: ya puede haber tarjetas impresas.

## 3. Pasar a la app

**Siempre con la lista completa:** los territorios que no estén en la lista se borran de la app.

```sh
PYTHONIOENCODING=utf8 .venv/Scripts/python tools/manzanas.py $(seq 1 86)
git diff -U0 js/manzanas-data.js | grep -oE '^\+ +[0-9]+:'   # territorios que cambiaron
node --test tests/*.test.mjs
```

Es normal que cambien los 86 archivos de `tarjetas/`: llevan la fecha «Actualizado». Lo que cuenta es la lista de territorios del segundo comando.

La herramienta vuelve a leer OpenStreetMap, así que puede cambiar un territorio que nadie pidió. Si pasa, no publicar: decir cuáles son y compararlos.

`js/manzanas-data.js` y `tarjetas/` solo los escribe la herramienta; nunca editarlos a mano. Si cambia la lista de territorios con manzanas, actualizar `PUBLICADOS` en `tests/manzanas.test.mjs` y el README.

## 4. Publicar

Seguir los pasos de `/publicar` (hay que subir `VERSION`).

## Para afinar más adelante

- 35, 83 y 86: no tienen tarjeta vieja.
- 23, 24, 70, 78, 82, 84 y 85: solo tienen las calles de OpenStreetMap.
