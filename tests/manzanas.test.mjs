// Ejecutar con: node --test tests/manzanas.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { MANZANAS, ACTUALIZADO } from '../js/manzanas-data.js';
import { perimetro, dentro, distanciaBorde } from '../js/perimetros.js';

const raiz = new URL('../', import.meta.url);
const LETRAS = 'abcdefghij';

// Los 59 revisados: todos menos el 1 (le faltan calles en OpenStreetMap) y los 26 «a revisar».
const PUBLICADOS = '4 5 6 7 8 9 10 11 12 13 14 15 16 18 19 20 21 22 25 26 28 29 30 31 32 33 34 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 54 55 57 58 59 64 65 66 69 71 72 73 75 76 77 79'.split(' ');

test('los territorios con manzanas publicadas son los 59 revisados', () => {
  assert.deepEqual(Object.keys(MANZANAS), PUBLICADOS);
  assert.match(ACTUALIZADO, /^\d{4}-\d{2}-\d{2}$/);
});

test('cada manzana está numerada en orden y queda dentro de su territorio', () => {
  for (const [t, lista] of Object.entries(MANZANAS)) {
    const pol = perimetro(t);
    assert.deepEqual(lista.map((m) => m.n), lista.map((_, i) => i + 1), `territorio ${t}`);
    for (const m of lista) {
      assert.ok(m.contorno.length >= 3, `territorio ${t}, manzana ${m.n}`);
      assert.ok(dentro(...m.etiqueta, pol), `territorio ${t}, manzana ${m.n}: el número cae afuera`);
      for (const p of m.contorno) {
        assert.ok(dentro(...p, pol) || distanciaBorde(...p, pol) <= 2, `territorio ${t}, manzana ${m.n}`);
      }
    }
  }
});

test('las esquinas van con letras seguidas desde la a', () => {
  for (const [t, lista] of Object.entries(MANZANAS)) {
    for (const m of lista) {
      assert.ok(m.esquinas.length >= 2, `territorio ${t}, manzana ${m.n}`);
      assert.equal(m.esquinas.map((e) => e.letra).join(''), LETRAS.slice(0, m.esquinas.length));
      for (const e of m.esquinas) assert.equal(e.punto.length, 2);
    }
  }
});

test('la esquina a es la del noroeste de la manzana', () => {
  for (const [t, lista] of Object.entries(MANZANAS)) {
    for (const m of lista) {
      const lats = m.contorno.map((p) => p[0]);
      const lngs = m.contorno.map((p) => p[1]);
      const no = [Math.max(...lats), Math.min(...lngs)];
      // En metros, como lo calcula tools/manzanas.py (un grado de longitud mide menos que uno de latitud).
      const k = Math.cos((no[0] * Math.PI) / 180);
      const d = (p) => Math.hypot((p[0] - no[0]) * 110574, (p[1] - no[1]) * k * 111320);
      const a = d(m.esquinas[0].punto);
      // 1 m de tolerancia: en una manzana girada 45° dos esquinas quedan casi igual de cerca
      // del noroeste, y el redondeo de las coordenadas puede cambiar cuál gana por centímetros.
      for (const e of m.esquinas) assert.ok(a <= d(e.punto) + 1, `territorio ${t}, manzana ${m.n}, esquina ${e.letra}`);
    }
  }
});

test('hay una tarjeta S-12-S por cada territorio con manzanas, y ninguna de más', () => {
  const svgs = readdirSync(new URL('tarjetas/', raiz)).filter((f) => f.endsWith('.svg')).sort();
  assert.deepEqual(svgs, Object.keys(MANZANAS).map((t) => `terr-${t}.svg`).sort());
  for (const f of svgs) {
    const svg = readFileSync(new URL(`tarjetas/${f}`, raiz), 'utf8');
    assert.match(svg, /^<svg /);
    assert.match(svg, /Tarjeta del mapa del territorio/);
  }
  assert.ok(existsSync(new URL('tools/manzanas.py', raiz)));
});

test('el service worker guarda los datos de las manzanas', () => {
  const sw = readFileSync(new URL('sw.js', raiz), 'utf8');
  assert.ok(sw.includes("'./js/manzanas-data.js'"));
});
