// Ejecutar con: node --test tests/acceso.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contadorDeToques, noEnCasaVisible } from '../js/acceso.js';

const serie = (tiempos) => {
  const toque = contadorDeToques();
  return tiempos.map(toque);
};

test('tres toques con hasta 1 segundo entre uno y otro', () => {
  assert.deepEqual(serie([0, 300, 600]), [false, false, true]);
  assert.deepEqual(serie([5000, 6000, 7000]), [false, false, true]);
});

test('si pasa más de 1 segundo, la cuenta empieza de nuevo', () => {
  assert.deepEqual(serie([0, 1001, 2002, 3003]), [false, false, false, false]);
  assert.deepEqual(serie([0, 500, 1600, 2000, 2400]), [false, false, false, false, true]);
});

test('después de completar la serie hacen falta otros tres toques', () => {
  assert.deepEqual(serie([0, 100, 200, 300, 400, 500]), [false, false, true, false, false, true]);
});

test('«No en casa» está oculta para quien empieza y visible para quien ya la usaba', () => {
  assert.equal(noEnCasaVisible(), false);
  assert.equal(noEnCasaVisible({ territorio: '42' }), true);
  assert.equal(noEnCasaVisible({ nombre: 'Prueba' }), true);
  assert.equal(noEnCasaVisible({ lugares: 3 }), true);
});

test('lo elegido en el celular manda sobre lo demás', () => {
  assert.equal(noEnCasaVisible({ guardado: '1' }), true);
  assert.equal(noEnCasaVisible({ guardado: '0', territorio: '42', nombre: 'Prueba', lugares: 3 }), false);
});
