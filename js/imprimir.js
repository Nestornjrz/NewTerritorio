// Página para imprimir las tarjetas de territorio (imprimir.html?t=5 o ?t=1-20; sin t, todas).
// Van de a pares en cada hoja A4 (1 con 2, 3 con 4…), cada una de 15,5 × 9,5 cm con marcas de corte.
// Cada tarjeta: número, mapa de calles con el contorno del territorio y los vecinos, norte,
// escala y un código QR que abre el territorio en Google My Maps.
import { leerRangos, hojasDePares, titulo, mapsUrl } from './territorios-data.js';
import { PERIMETROS, centro } from './perimetros.js';
import { ACTUALIZADO } from './perimetros-data.js';
import { MANZANAS } from './manzanas-data.js';

const L = window.L;
const $ = (sel) => document.querySelector(sel);

const CONTORNO = '#c2410c';
const A_LA_VEZ = 3;            // mapas que se cargan al mismo tiempo (para no saturar OpenStreetMap)
const ESPERA_MAX_MS = 20000;   // si un mapa no termina de cargar, se sigue con el siguiente

// Rectángulo enorme alrededor de la zona: con el territorio como agujero, aclara todo lo de afuera.
const MUNDO = [[-26.5, -58.5], [-26.5, -56.5], [-24.2, -56.5], [-24.2, -58.5]];

function qrSvg(texto) {
  const qr = window.qrcode(0, 'M');
  qr.addData(texto);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`;
  }
  return `<svg viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges" role="img" aria-label="Código QR para abrir en Google Maps">
    <rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

function fecha(iso) {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

// Los territorios con manzanas revisadas tienen su tarjeta S-12-S ya dibujada (tarjetas/terr-N.svg).
function tarjetaS12(n) {
  return `
    <article class="tarjeta tarjeta-s12" data-t="${n}">
      <img src="tarjetas/terr-${n}.svg" alt="Tarjeta S-12-S del territorio ${n}">
    </article>`;
}

// Marcas de corte en las cuatro esquinas, por fuera de la tarjeta (155 × 95 mm, 8 mm alrededor).
const MARCAS = `<svg class="marcas" viewBox="0 0 171 111" aria-hidden="true">
  <path d="M0 8H6M8 0V6M165 8H171M163 0V6M0 103H6M8 105V111M165 103H171M163 105V111" stroke="#000" stroke-width="0.2" fill="none"/>
</svg>`;

function hojaHtml(par) {
  return `<section class="hoja">${par.map((n) => `<div class="corte">${MARCAS}${tarjetaHtml(n)}</div>`).join('')}</section>`;
}

// En pantalla, la hoja A4 se achica para que entre en el ancho (en el celular); al imprimir, tamaño real.
function ajustarEscala() {
  const ancho = document.documentElement.clientWidth - 24;
  const hoja = 210 * 96 / 25.4; // 210 mm en píxeles
  document.documentElement.style.setProperty('--escala', String(Math.min(1, ancho / hoja)));
}

function esperarImagen(img) {
  if (img.complete && img.naturalWidth) return Promise.resolve();
  return new Promise((r) => {
    img.addEventListener('load', r, { once: true });
    img.addEventListener('error', r, { once: true });
    setTimeout(r, ESPERA_MAX_MS);
  });
}

function tarjetaHtml(n) {
  if (MANZANAS[String(n)]) return tarjetaS12(n);
  return `
    <article class="tarjeta" data-t="${n}">
      <div class="cabecera">
        <div class="numero"><span>Territorio</span><strong>${n}</strong></div>
        <div class="titulos">
          <strong>Los Manantiales</strong>
          <span>Tarjeta de territorio · ${titulo(n)}</span>
          <span>Contorno del ${fecha(ACTUALIZADO)}</span>
        </div>
        <div class="qr">${qrSvg(mapsUrl(centro(n), 18))}<span>Abrir en Google Maps</span></div>
      </div>
      <div class="mapa"><div class="norte" aria-label="Norte">N</div></div>
    </article>`;
}

// Dibuja el mapa de una tarjeta y espera a que carguen las imágenes de las calles.
function dibujarMapa(n, el) {
  const anillo = PERIMETROS[String(n)];
  const map = L.map(el, {
    zoomControl: false,
    attributionControl: false,
    dragging: false,
    touchZoom: false,
    scrollWheelZoom: false,
    doubleClickZoom: false,
    boxZoom: false,
    keyboard: false,
    zoomSnap: 0.25,
    fadeAnimation: false,
    zoomAnimation: false,
  });
  L.control.attribution({ prefix: false }).addTo(map);
  L.control.scale({ metric: true, imperial: false, position: 'bottomleft', maxWidth: 120 }).addTo(map);
  map.fitBounds(L.latLngBounds(anillo), { padding: [28, 28], maxZoom: 19 });

  const calles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    crossOrigin: true,
    attribution: '&copy; OpenStreetMap',
  });
  const listo = new Promise((r) => {
    calles.once('load', r);
    setTimeout(r, ESPERA_MAX_MS);
  });
  calles.addTo(map);

  // Lo de afuera, más claro; los vecinos con su número; el territorio con un borde grueso.
  L.polygon([MUNDO, anillo], { stroke: false, fillColor: '#fff', fillOpacity: 0.5, interactive: false }).addTo(map);
  const vista = map.getBounds();
  for (const [t, otro] of Object.entries(PERIMETROS)) {
    if (t === String(n)) continue;
    const pol = L.polygon(otro, { color: '#444', weight: 1.2, opacity: 0.7, dashArray: '4 3', fill: false, interactive: false }).addTo(map);
    const c = pol.getCenter();
    if (vista.pad(-0.04).contains(c)) {
      pol.bindTooltip(t, { permanent: true, direction: 'center', className: 'vecino', interactive: false });
    }
  }
  L.polygon(anillo, { color: CONTORNO, weight: 4, opacity: 1, fill: false, interactive: false }).addTo(map);
  return listo;
}

let tanda = 0; // si se elige otra lista mientras carga, la anterior se abandona

async function mostrar(texto) {
  const mia = ++tanda;
  const hojas = hojasDePares(leerRangos(texto).filter((n) => PERIMETROS[String(n)]));
  const nums = hojas.flat();
  const cont = $('#tarjetas');
  const estado = $('#estado');
  const btn = $('#imprimirBtn');
  if (!nums.length) {
    cont.innerHTML = '<p class="vacio">No hay territorios con ese número. Escribe, por ejemplo, 5 o 12-20.</p>';
    estado.textContent = '';
    btn.disabled = true;
    return;
  }
  cont.innerHTML = hojas.map(hojaHtml).join('');
  const resumen = `${nums.length} ${nums.length === 1 ? 'tarjeta' : 'tarjetas'} · ${hojas.length} ${hojas.length === 1 ? 'hoja' : 'hojas'} A4`;
  btn.disabled = true;

  const pendientes = [...nums];
  let hechos = 0;
  const avance = () => { estado.textContent = `Cargando mapas… ${hechos} de ${nums.length}`; };
  avance();
  const trabajar = async () => {
    while (pendientes.length && mia === tanda) {
      const n = pendientes.shift();
      const tarjeta = cont.querySelector(`[data-t="${n}"]`);
      await (MANZANAS[String(n)] ? esperarImagen(tarjeta.querySelector('img')) : dibujarMapa(n, tarjeta.querySelector('.mapa')));
      hechos++;
      if (mia === tanda) avance();
    }
  };
  await Promise.all(Array.from({ length: A_LA_VEZ }, trabajar));
  if (mia !== tanda) return;
  estado.textContent = `${resumen}. Listas para imprimir.`;
  btn.disabled = false;
}

function init() {
  const params = new URLSearchParams(location.search);
  const inicial = params.get('t') || '';
  $('#cuales').value = inicial;
  $('#elegirForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const texto = $('#cuales').value.trim();
    const url = new URL(location.href);
    if (texto) url.searchParams.set('t', texto);
    else url.searchParams.delete('t');
    history.replaceState(null, '', url);
    mostrar(texto);
  });
  $('#imprimirBtn').addEventListener('click', () => window.print());
  ajustarEscala();
  addEventListener('resize', ajustarEscala);
  mostrar(inicial);
}

init();
