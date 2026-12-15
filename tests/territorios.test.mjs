// Ejecutar con: node --test tests/territorios.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TERRITORIOS, CEDIDOS, DISPONIBLES, CANTIDAD, MAPA_ID,
  territorio, titulo, numeroCorto, mapsUrl, leerRangos, hojasDePares,
} from '../js/territorios-data.js';
import { centro, dentro, perimetro } from '../js/perimetros.js';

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
  for (const f of ['./js/territorios.js', './js/territorios-data.js', './js/perimetros-data.js',
    './imprimir.html', './js/imprimir.js', './css/imprimir.css']) {
    assert.ok(sw.includes(`'${f}'`), f);
  }
  // Los nombres de la app anterior no deben aparecer: las dos pueden estar en el mismo sitio.
  assert.match(sw, /const SHELL_CACHE = `nt-shell-/);
  assert.match(sw, /const TILE_CACHE = 'nt-tiles-/);
  assert.match(sw, /const SHARE_INBOX = 'nt-share-inbox'/);
  assert.doesNotMatch(sw, /TARJETAS_CACHE|'tarjetas-/);
});

test('qué territorios imprimir: números sueltos, rangos y todos', () => {
  assert.deepEqual(leerRangos(''), Array.from({ length: 86 }, (_, i) => i + 1));
  assert.equal(leerRangos('todos').length, 86);
  assert.deepEqual(leerRangos('5'), [5]);
  assert.deepEqual(leerRangos('12-15, 3'), [3, 12, 13, 14, 15]);
  assert.deepEqual(leerRangos('15 - 12; 13'), [12, 13, 14, 15]);
  assert.deepEqual(leerRangos('84-90 0 abc'), [84, 85, 86]);
  assert.deepEqual(leerRangos('abc'), []);
});

test('cada hoja A4 lleva un par fijo: elegir uno trae también el otro', () => {
  assert.deepEqual(hojasDePares([1]), [[1, 2]]);
  assert.deepEqual(hojasDePares([2]), [[1, 2]]);
  assert.deepEqual(hojasDePares([1, 2]), [[1, 2]]);
  assert.deepEqual(hojasDePares([6, 3, 12, 13]), [[3, 4], [5, 6], [11, 12], [13, 14]]);
  assert.deepEqual(hojasDePares([86]), [[85, 86]]);
  assert.equal(hojasDePares(leerRangos('')).length, 43);
  assert.deepEqual(hojasDePares([]), []);
});

test('el centro de cada territorio está en la zona y abre Google Maps ahí', () => {
  for (let n = 1; n <= 86; n++) {
    const [lat, lng] = centro(n);
    assert.ok(lat > -25.4 && lat < -25.35 && lng > -57.5 && lng < -57.44, `territorio ${n}`);
  }
  assert.equal(centro(87), null);
  assert.match(mapsUrl(centro(42), 18), /&ll=-25\.\d+%2C-57\.\d+&z=18$/);
  // En un territorio convexo como el 42, el centro cae adentro.
  assert.ok(dentro(...centro(42), perimetro(42)));
});

test('el service worker abre la página de impresión y no la app', () => {
  const sw = readFileSync(new URL('sw.js', raiz), 'utf8');
  assert.match(sw, /pathname\.endsWith\('\/imprimir\.html'\) \? '\.\/imprimir\.html' : '\.\/index\.html'/);
});
