// Recorrido de prueba por la app, como en el celular: Territorios, elegir un territorio, ver todos,
// trabajarlo, No en casa (lista y mapa) y pantalla completa. Saca fotos de cada paso y avisa si
// algo no aparece o hay errores de JavaScript.
//
// Uso (desde la carpeta del repositorio; necesita Chrome):
//   node tools/probar/recorrido.mjs [carpeta-de-fotos] [--ancho 343] [--territorio 42]
// Sin carpeta, las fotos quedan en la carpeta temporal del sistema (se muestra al final).
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { abrirChrome, esperar, servidor } from './cdp.mjs';

const args = process.argv.slice(2);
const opcion = (nombre, porDefecto) => {
  const i = args.indexOf(nombre);
  if (i < 0) return porDefecto;
  const valor = args[i + 1];
  args.splice(i, 2);
  return valor;
};
const ancho = Number(opcion('--ancho', 343));
const terr = String(opcion('--territorio', 42));
const carpeta = resolve(args[0] || join(tmpdir(), 'territorio-nuevo-pruebas'));
mkdirSync(carpeta, { recursive: true });

const srv = await servidor();
const ch = await abrirChrome({ ancho });
const fallas = [];
const revisar = (ok, texto) => {
  console.log(`${ok ? '✓' : '✗'} ${texto}`);
  if (!ok) fallas.push(texto);
};
let paso = 0;
const foto = (nombre) => ch.foto(join(carpeta, `${++paso}-${nombre}.png`));

try {
  await ch.ir(srv.url);
  revisar(await ch.ev('document.body.dataset.section') === 'territorios', 'la app empieza en Territorios');
  revisar(await ch.ev('!!document.querySelector(".tabbar")?.offsetHeight'), 'se ve la barra de abajo');
  await foto('territorios');

  await ch.clic('#terrPickBtn', 400);
  revisar(await ch.ev('document.querySelectorAll("#terrGrid [data-terr]").length') > 0, 'el menú muestra los números');
  await ch.clic(`#terrGrid [data-terr="${terr}"]`, 1500);
  const alto = await ch.ev('document.querySelector("#terrSel").offsetHeight');
  revisar(alto <= 70, `la tarjeta del territorio ${terr} es compacta (${alto} px)`);
  revisar(await ch.ev('document.querySelector("#terrSel").scrollWidth <= document.querySelector("#terrSel").clientWidth'), 'nada se sale de la tarjeta');
  await foto(`territorio-${terr}`);

  await ch.clic('[data-ver-todos]', 1500);
  await foto('todos');
  await ch.clic('#terrMap [aria-label="Ver todo el territorio"]', 1500);

  await ch.clic('[data-trabajar]', 800);
  if (await ch.ev('document.querySelector("#welcomeDialog")?.open')) {
    await ch.ev('document.querySelector("#welcomeName").value = "Prueba"; document.querySelector("#welcomeForm").requestSubmit()');
    await esperar(600);
  }
  revisar(await ch.ev('document.body.dataset.section') === 'no-en-casa', 'Trabajar lleva a No en casa');
  await foto('no-en-casa');

  await ch.clic('.tab[data-view=map]', 2000);
  revisar(await ch.ev('document.querySelector("#map").offsetHeight') > 200, 'se ve el mapa de No en casa');
  await foto('mapa');
  await ch.clic('#map [aria-label="Pantalla completa"]', 800);
  const vh = await ch.ev('innerHeight');
  revisar(await ch.ev('document.querySelector("#map").offsetHeight') >= vh - 2, 'pantalla completa ocupa toda la pantalla');
  await foto('pantalla-completa');
  await ch.ev('history.back()');
  await esperar(800);
  revisar(!(await ch.ev('document.body.classList.contains("mapa-completo")')), '«atrás» sale de la pantalla completa');

  revisar(ch.errores.length === 0, `sin errores de JavaScript${ch.errores.length ? `:\n  ${ch.errores.join('\n  ')}` : ''}`);
} catch (e) {
  fallas.push(e.message);
  console.error(`✗ ${e.message}`);
} finally {
  await ch.cerrar();
  srv.close();
}

console.log(`\nFotos en: ${carpeta}`);
console.log(fallas.length ? `${fallas.length} problema(s).` : 'Todo bien.');
process.exit(fallas.length ? 1 : 0);
