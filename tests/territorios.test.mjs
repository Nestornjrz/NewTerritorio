// Ejecutar con: node --test tests/territorios.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TERRITORIOS, CEDIDOS, DISPONIBLES, CANTIDAD, MAPA_ID,
  territorio, titulo, numeroCorto, mapsUrl,
} from '../js/territorios-data.js';

const raiz = new URL('../', import.meta.url);

test('hay 86 territorios numerados del 1 al 86', () => {
  assert.equal(CANTIDAD, 86);
  assert.equal(TERRITORIOS.length, 86);
  assert.deepEqual(TERRITORIOS.map((t) => t.n), Array.from({ length: 86 }, (_, i) => i + 1));
});

test('para guardar ubicaciones se eligen los no cedidos, como texto', () => {
  assert.equal(DISPONIBLES.length, 86 - CEDIDOS.length);
  for (const c of CEDIDOS) assert.ok(!DISPONIBLES.includes(String(c)), `cedido ${c}`);
  assert.deepEqual(DISPONIBLES.slice(0, 3), ['1', '2', '3']);
});

test('el enlace de Google Maps abre el mapa nuevo, centrado si se pide', () => {
  assert.equal(mapsUrl(), `https://www.google.com/maps/d/u/0/viewer?mid=${MAPA_ID}`);
  assert.equal(mapsUrl([-25.3746863, -57.4655362], 18),
    `https://www.google.com/maps/d/u/0/viewer?mid=${MAPA_ID}&ll=-25.374686%2C-57.465536&z=18`);
});

test('títulos, números y búsqueda', () => {
  assert.equal(titulo(7), 'Territorio 7');
  assert.equal(numeroCorto(3), '03');
  assert.equal(numeroCorto(86), '86');
  assert.equal(territorio('5').n, 5);
  assert.equal(territorio(87), null);
});

test('el service worker guarda los archivos de la app y usa cachés propias', () => {
  const sw = readFileSync(new URL('sw.js', raiz), 'utf8');
  for (const f of ['./js/territorios.js', './js/territorios-data.js', './js/perimetros-data.js']) {
    assert.ok(sw.includes(`'${f}'`), f);
  }
  // Los nombres de la app anterior no deben aparecer: las dos pueden estar en el mismo sitio.
  assert.match(sw, /const SHELL_CACHE = `nt-shell-/);
  assert.match(sw, /const TILE_CACHE = 'nt-tiles-/);
  assert.match(sw, /const SHARE_INBOX = 'nt-share-inbox'/);
  assert.doesNotMatch(sw, /tarjetas/);
});
