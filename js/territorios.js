// Sección "Territorios" (la primera de la app) y barra inferior para cambiar entre secciones.
// Se elige el territorio en el mapa, en la grilla o con el GPS, y desde ahí se va a trabajarlo.
import { TERRITORIOS, CEDIDOS, DISPONIBLES, territorio, numeroCorto } from './territorios-data.js';
import { PERIMETROS, LIMITE, TOLERANCIA, centro, territorioEn, distanciaBorde } from './perimetros.js';
import { fondoMapa, locateControl, manzanasLayer, placeMarker } from './map.js';
import { pendientesPorTerritorio } from './visitas.js';
import { MANZANAS } from './manzanas-data.js';
import { contadorDeToques, noEnCasaVisible } from './acceso.js';

const $ = (sel) => document.querySelector(sel);
const SECCIONES = ['territorios', 'no-en-casa'];
const CLAVE_SECCION = 'nt.seccion';
const CLAVE_NO_EN_CASA = 'nt.verNoEnCasa'; // '1' visible, '0' oculta; sin valor, todavía no se eligió

const COLOR = '#1f5f8b';
const COLOR_ELEGIDO = '#e07a10';
const COLOR_CEDIDO = '#8a949c';
const COLOR_PENDIENTE = '#d98b00'; // el de la etiqueta «No en casa»
const PUNTO_NORMAL = { color: '#ffffff', weight: 2.5 };
const PUNTO_TOCADO = { color: '#1c2630', weight: 4 };

/* ---------- Secciones (barra inferior) ---------- */

let seccion = 'territorios';
let alCambiar = () => {};
// Lo que la sección necesita de "No en casa" (los pone app.js).
let app = {
  actual: () => '',            // territorio que se está trabajando
  contar: () => new Map(),     // lugares guardados por territorio
  elegir: () => {},            // empezar a trabajar un territorio
  avisar: () => {},            // mensaje breve en pantalla
  pendientes: () => [],        // «No en casa» pendientes de todos los territorios
  fichaCasa: () => '',         // datos de una casa, para mostrar al tocarla
  irACasa: () => {},           // verla en "No en casa", en su territorio
};

// «No en casa» empieza oculta (ver acceso.js): sin su botón, sin «Trabajar» y sin «Ver casas».
let conNoEnCasa = false;

function mostrarNoEnCasa(visible) {
  conNoEnCasa = visible;
  localStorage.setItem(CLAVE_NO_EN_CASA, visible ? '1' : '0');
  if (!visible && verCasas) alternarCasas();
  aplicarNoEnCasa();
}

function aplicarNoEnCasa() {
  document.querySelector('.tabbar-item[data-section="no-en-casa"]').hidden = !conNoEnCasa;
  if (botonCasas) botonCasas.hidden = !conNoEnCasa;
  renderElegido();
}

// Desde Ajustes. Los datos no se tocan.
export function ocultarNoEnCasa() {
  mostrarNoEnCasa(false);
  mostrarSeccion('territorios');
}

// Con los datos ya cargados: quien tiene casas guardadas la ve, aunque no haya elegido territorio.
export function revisarAccesoConLugares(lugares) {
  if (!conNoEnCasa && noEnCasaVisible({ guardado: localStorage.getItem(CLAVE_NO_EN_CASA), lugares })) mostrarNoEnCasa(true);
}

export function seccionActual() {
  return seccion;
}

function seccionInicial() {
  if (!conNoEnCasa) return 'territorios';
  // Un archivo recibido desde WhatsApp se importa en "No en casa".
  if (new URLSearchParams(location.search).has('compartido')) return 'no-en-casa';
  const desdeEnlace = location.hash.slice(1);
  if (SECCIONES.includes(desdeEnlace)) return desdeEnlace;
  // Sin territorio elegido, se empieza siempre por el mapa de territorios.
  if (!app.actual()) return 'territorios';
  const guardada = localStorage.getItem(CLAVE_SECCION);
  return SECCIONES.includes(guardada) ? guardada : 'territorios';
}

export function mostrarSeccion(nueva) {
  if (!SECCIONES.includes(nueva) || (nueva === 'no-en-casa' && !conNoEnCasa)) return;
  const cambio = nueva !== seccion;
  seccion = nueva;
  for (const s of SECCIONES) $(`#sec-${s}`).hidden = s !== nueva;
  for (const b of document.querySelectorAll('.tabbar-item')) {
    b.setAttribute('aria-selected', String(b.dataset.section === nueva));
  }
  document.body.dataset.section = nueva;
  localStorage.setItem(CLAVE_SECCION, nueva);
  if (location.hash !== `#${nueva}`) {
    history.replaceState(history.state, '', `${location.pathname}${location.search}#${nueva}`);
  }
  if (nueva === 'territorios') mostrarTerritorios();
  if (cambio) alCambiar(nueva);
}

/* ---------- Territorio elegido ---------- */

// El que se tocó en el mapa o en la grilla. Al abrir la sección es el que se está trabajando.
let elegido = '';

function elegirTerritorio(t, { acercar = true } = {}) {
  elegido = t ? String(t) : '';
  soltarCasa();
  renderGrilla();
  renderElegido();
  pintarMapa();
  if (acercar && elegido) acercarA(elegido);
}

const ICONO_TODOS = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const ICONO_ENCUADRAR = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/></svg>';
const ICONO_IMPRIMIR = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

// Tarjeta flotante sobre el mapa, en una sola fila: el territorio elegido (tocarlo lo encuadra),
// Trabajar, Ver todos los territorios, Imprimir y cerrar.
function renderElegido() {
  const caja = $('#terrSel');
  if (botonEncuadrar) botonEncuadrar.style.display = elegido ? '' : 'none';
  // Sin territorio elegido, el botón de arriba dice "Elegir territorio".
  document.querySelector('#terrPickBtn .territory-caption').textContent = elegido ? 'Territorio' : 'Elegir territorio';
  $('#terrPickLabel').textContent = elegido;
  $('#terrPickLabel').hidden = !elegido;
  if (casaTocada) {
    const ficha = app.fichaCasa(casaTocada);
    if (ficha) {
      caja.innerHTML = ficha;
      return;
    }
    casaTocada = ''; // ya no está
  }
  if (!elegido) {
    caja.innerHTML = '<p class="terr-sel-vacio">Toca un territorio o usa <strong>¿Dónde estoy?</strong></p>';
    return;
  }
  const t = territorio(elegido);
  const n = app.contar().get(elegido) || 0;
  const esActual = elegido === app.actual();
  const manzanas = MANZANAS[elegido]?.length || 0;
  // Una sola línea corta: que lo estás trabajando ya lo dice el botón "Seguir".
  const datos = [
    manzanas ? `${manzanas} ${manzanas === 1 ? 'manzana' : 'manzanas'}` : '',
    n ? `${n} ${n === 1 ? 'lugar' : 'lugares'}` : '',
  ].filter(Boolean).join(' · ') || 'Sin lugares';
  caja.innerHTML = `
    <div class="terr-sel-fila">
      <button class="terr-sel-titulo" type="button" data-encuadrar aria-label="Ver todo el territorio ${elegido}" title="Ver todo el territorio">
        <strong><span class="largo">Territorio</span><span class="corto">Terr.</span> ${elegido}</strong>
        ${t?.cedido ? '<span class="terr-cedido">Cedido</span>' : `<span>${datos}</span>`}
      </button>
      ${t?.cedido || !conNoEnCasa ? '' : `<button class="btn" type="button" data-trabajar="${elegido}">${esActual ? 'Seguir' : 'Trabajar'}</button>`}
      <button class="btn btn-outline btn-icono" type="button" data-ver-todos aria-label="Ver todos los territorios" title="Ver todos los territorios">${ICONO_TODOS}</button>
      <a class="btn btn-outline btn-icono" href="imprimir.html?t=${elegido}" target="_blank" rel="noopener" aria-label="Imprimir tarjeta" title="Imprimir tarjeta">${ICONO_IMPRIMIR}</a>
      <button class="icon-btn" type="button" data-cerrar aria-label="Cerrar">✕</button>
    </div>`;
}

// Botón del mapa (debajo de "¿Dónde estoy?") que encuadra el territorio elegido: se ven todas sus
// manzanas. Solo aparece con un territorio elegido.
let botonEncuadrar = null;
function controlEncuadrar() {
  const Control = L.Control.extend({
    options: { position: 'topleft' },
    onAdd() {
      botonEncuadrar = L.DomUtil.create('button', 'map-btn');
      botonEncuadrar.type = 'button';
      botonEncuadrar.title = 'Ver todo el territorio';
      botonEncuadrar.setAttribute('aria-label', 'Ver todo el territorio');
      botonEncuadrar.innerHTML = ICONO_ENCUADRAR;
      botonEncuadrar.style.display = elegido ? '' : 'none';
      L.DomEvent.disableClickPropagation(botonEncuadrar);
      L.DomEvent.on(botonEncuadrar, 'click', (e) => {
        L.DomEvent.preventDefault(e);
        if (elegido) acercarA(elegido);
      });
      return botonEncuadrar;
    },
  });
  return new Control();
}

/* ---------- Casas de todos los territorios ---------- */

// Botón "Ver casas" (apagado al abrir la app): los «No en casa» pendientes de todos los territorios.
// De lejos, un número por territorio; de cerca, un punto por casa.
const ZOOM_CASAS = 15;
let verCasas = false;
let botonCasas = null;
let capaCasas = null;
let casaTocada = ''; // id de la casa cuyos datos se ven en la tarjeta de abajo
let puntos = new Map(); // id de la casa → su punto en el mapa
const ICONO_CASA = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

function controlCasas() {
  const Control = L.Control.extend({
    options: { position: 'topright' }, // a la izquierda taparía territorios al verlos todos
    onAdd() {
      botonCasas = L.DomUtil.create('button', 'map-btn map-btn-texto map-btn-icono');
      botonCasas.type = 'button';
      botonCasas.id = 'verCasasBtn';
      botonCasas.hidden = !conNoEnCasa;
      botonCasas.setAttribute('aria-pressed', 'false');
      botonCasas.innerHTML = `${ICONO_CASA}<span>Ver casas</span>`;
      L.DomEvent.disableClickPropagation(botonCasas);
      L.DomEvent.on(botonCasas, 'click', (e) => {
        L.DomEvent.preventDefault(e);
        alternarCasas();
      });
      return botonCasas;
    },
  });
  return new Control();
}

function soltarCasa() {
  puntos.get(casaTocada)?.setStyle(PUNTO_NORMAL);
  casaTocada = '';
}

// Los datos van en la tarjeta de abajo: en un globo los taparían los botones del mapa.
function tocarCasa(id) {
  soltarCasa();
  casaTocada = id;
  renderElegido();
  const punto = puntos.get(id);
  if (!punto) return;
  punto.setStyle(PUNTO_TOCADO).bringToFront();
  mapa.panInside(punto.getLatLng(), { paddingTopLeft: [40, 40], paddingBottomRight: [40, $('#terrSel').offsetHeight + 60] });
}

function alternarCasas() {
  const porTerritorio = pendientesPorTerritorio(app.pendientes());
  if (!verCasas && !porTerritorio.size) {
    app.avisar('No hay «No en casa» pendientes guardados en este celular.');
    return;
  }
  verCasas = !verCasas;
  soltarCasa();
  renderElegido();
  botonCasas.setAttribute('aria-pressed', String(verCasas));
  pintarCasas();
  if (!verCasas) return;
  const n = [...porTerritorio.values()].reduce((a, b) => a + b, 0);
  const t = porTerritorio.size;
  app.avisar(`${n} «No en casa» ${n === 1 ? 'pendiente' : 'pendientes'} en ${t} ${t === 1 ? 'territorio' : 'territorios'}`);
}

function pintarCasas() {
  capaCasas?.remove();
  capaCasas = null;
  puntos = new Map();
  if (!mapa || !verCasas) return;
  capaCasas = L.layerGroup();
  const casas = app.pendientes();
  if (mapa.getZoom() >= ZOOM_CASAS) {
    for (const p of casas) {
      const punto = placeMarker(p.lat, p.lng, COLOR_PENDIENTE, 'casas').on('click', () => tocarCasa(p.id)).addTo(capaCasas);
      if (p.id === casaTocada) punto.setStyle(PUNTO_TOCADO);
      puntos.set(p.id, punto);
    }
  } else {
    for (const [t, n] of pendientesPorTerritorio(casas)) {
      const c = centro(t);
      if (!c) continue;
      const texto = `Territorio ${t}: ${n} «No en casa» ${n === 1 ? 'pendiente' : 'pendientes'}`;
      L.marker(c, {
        pane: 'casas', title: texto, alt: texto,
        icon: L.divIcon({ className: 'terr-casas', html: `<span>${n}</span>`, iconSize: [32, 32] }),
      }).on('click', () => elegirTerritorio(t)).addTo(capaCasas);
    }
  }
  capaCasas.addTo(mapa);
}

/* ---------- Grilla de territorios ---------- */

function renderGrilla() {
  const counts = app.contar();
  const actual = app.actual();
  $('#terrResumen').textContent = `${TERRITORIOS.length} territorios${CEDIDOS.length ? ` · ${CEDIDOS.length} cedidos` : ''}`;
  $('#terrGrid').innerHTML = TERRITORIOS.map((t) => {
    const s = String(t.n);
    const n = counts.get(s) || 0;
    const clases = [t.cedido && 'cedido', s === actual && 'actual', s === elegido && 'elegido'].filter(Boolean).join(' ');
    return `
    <button class="terr-btn ${clases}" type="button" data-terr="${t.n}" aria-pressed="${s === elegido}"
      aria-label="Territorio ${t.n}${t.cedido ? ', cedido' : ''}${s === actual ? ', lo estás trabajando' : ''}${n ? `, ${n} lugares` : ''}">
      <span class="terr-num">${numeroCorto(t.n)}</span>
      ${t.cedido ? '<span class="terr-flag">Cedido</span>' : n ? `<span class="pick-count">${n} ${n === 1 ? 'lugar' : 'lugares'}</span>` : ''}
    </button>`;
  }).join('');
}

/* ---------- Mapa de los territorios ---------- */

const L = window.L;
let mapa = null;
let poligonos = new Map(); // territorio → polígono de Leaflet
let yo = null;             // círculo con la posición del GPS
let acercado = false;      // la primera vez se acerca al territorio que se está trabajando
let capaManzanas = null;   // manzanas del territorio elegido
let manzanasDe = '';

function estilo(t) {
  const info = territorio(t);
  if (t === elegido) return { color: COLOR_ELEGIDO, weight: 3.5, opacity: 1, fillColor: COLOR_ELEGIDO, fillOpacity: 0.22 };
  if (info?.cedido) return { color: COLOR_CEDIDO, weight: 1.5, opacity: 0.8, fillColor: COLOR_CEDIDO, fillOpacity: 0.25 };
  if (t === app.actual()) return { color: COLOR, weight: 3, opacity: 0.95, fillColor: COLOR, fillOpacity: 0.18 };
  return { color: COLOR, weight: 1.5, opacity: 0.8, fillColor: COLOR, fillOpacity: 0.06 };
}

function etiqueta(t) {
  if (t === elegido) return 'terr-label elegido';
  return t === app.actual() ? 'terr-label actual' : 'terr-label';
}

function crearMapa() {
  // Zoom en cuartos: así el área completa llena la pantalla del celular.
  mapa = L.map('terrMap', { zoomControl: true, zoomSnap: 0.25 });
  fondoMapa(mapa, (m) => app.avisar(m));
  locateControl(dondeEstoy, { texto: '¿Dónde estoy?', position: 'topleft' }).addTo(mapa);
  controlEncuadrar().addTo(mapa);
  controlCasas().addTo(mapa);
  // Panel propio: el territorio elegido se trae al frente y taparía las casas.
  mapa.createPane('casas').style.zIndex = 620;
  let cerca = null;
  mapa.on('zoomend', () => {
    const ahora = mapa.getZoom() >= ZOOM_CASAS;
    if (ahora !== cerca) pintarCasas(); // solo al pasar de números a puntos, o al revés
    cerca = ahora;
  });

  // Los números se ocultan de lejos: con 86 territorios no se leerían.
  const etiquetas = () => mapa.getContainer().classList.toggle('sin-etiquetas', mapa.getZoom() < 15);
  mapa.on('zoomend', etiquetas);

  if (LIMITE) {
    L.polygon(LIMITE, { color: '#5f6b76', weight: 2, opacity: 0.8, dashArray: '6 6', fill: false, interactive: false }).addTo(mapa);
  }
  for (const [t, anillo] of Object.entries(PERIMETROS)) {
    const pol = L.polygon(anillo, estilo(t))
      .bindTooltip(String(t), { permanent: true, direction: 'center', className: etiqueta(t) })
      .on('click', () => elegirTerritorio(t, { acercar: false }))
      .addTo(mapa);
    poligonos.set(t, pol);
  }
  verTodos();
  etiquetas();
}

function pintarMapa() {
  if (!mapa) return;
  for (const [t, pol] of poligonos) {
    pol.setStyle(estilo(t));
    const tip = pol.getTooltip();
    const clase = etiqueta(t);
    if (tip.options.className !== clase) {
      // La clase de una etiqueta fija no se puede cambiar en Leaflet: se vuelve a crear.
      pol.unbindTooltip().bindTooltip(String(t), { permanent: true, direction: 'center', className: clase });
    }
  }
  poligonos.get(elegido)?.bringToFront();
  if (manzanasDe !== elegido) {
    capaManzanas?.remove();
    capaManzanas = elegido ? manzanasLayer(mapa, elegido).addTo(mapa) : null;
    manzanasDe = elegido;
  }
}

// Márgenes para encuadrar: abajo se deja libre lo que tapa la tarjeta flotante.
function margenes() {
  const tapa = $('#terrSel').offsetHeight + 24;
  return { paddingTopLeft: [30, 30], paddingBottomRight: [30, tapa + 20], maxZoom: 18 };
}

function verTodos() {
  mapa.fitBounds(L.latLngBounds(LIMITE || Object.values(PERIMETROS).flat()), { ...margenes(), paddingTopLeft: [10, 10] });
}

function acercarA(t) {
  const pol = poligonos.get(String(t));
  if (pol) mapa.fitBounds(pol.getBounds(), margenes());
}

function mostrarTerritorios() {
  if (!mapa) {
    crearMapa();
    if (!elegido && app.actual()) elegido = app.actual();
  }
  renderGrilla();
  renderElegido();
  pintarMapa();
  pintarCasas(); // pudieron cambiar mientras se estaba en "No en casa"
  // El mapa estaba oculto: hay que volver a medirlo.
  requestAnimationFrame(() => {
    mapa.invalidateSize();
    // La primera vez, ya con la tarjeta dibujada (tapa la parte de abajo del mapa).
    if (!acercado) {
      if (elegido) acercarA(elegido);
      else verTodos();
      acercado = true;
    }
  });
}

/* ---------- ¿Dónde estoy? ---------- */

// Territorio donde está el punto: el que lo contiene o, si cae justo en el borde, el más cercano.
function territorioDelPunto(lat, lng) {
  const adentro = territorioEn(lat, lng);
  if (adentro) return adentro;
  let mejor = null;
  let min = TOLERANCIA;
  for (const [t, anillo] of Object.entries(PERIMETROS)) {
    const d = distanciaBorde(lat, lng, anillo);
    if (d <= min) {
      min = d;
      mejor = t;
    }
  }
  return mejor;
}

function dondeEstoy() {
  if (!navigator.geolocation) {
    app.avisar('Este celular no tiene GPS disponible.');
    return;
  }
  app.avisar('Buscando tu ubicación…');
  navigator.geolocation.getCurrentPosition((pos) => {
    const { latitude: lat, longitude: lng, accuracy } = pos.coords;
    yo?.remove();
    yo = L.layerGroup([
      L.circle([lat, lng], { radius: accuracy, color: '#1a73e8', weight: 1, fillOpacity: 0.12, interactive: false }),
      L.circleMarker([lat, lng], { radius: 8, color: '#fff', weight: 2.5, fillColor: '#1a73e8', fillOpacity: 1, interactive: false }),
    ]).addTo(mapa);
    const t = territorioDelPunto(lat, lng);
    if (t) {
      elegirTerritorio(t, { acercar: false });
      mapa.fitBounds(poligonos.get(t).getBounds().extend([lat, lng]), margenes());
      app.avisar(`Estás en el territorio ${t}${accuracy > 30 ? ` (GPS ±${Math.round(accuracy)} m: revisa en el mapa)` : ''}`);
    } else {
      mapa.setView([lat, lng], 16);
      app.avisar('Estás fuera de los territorios de Los Manantiales.');
    }
  }, (err) => {
    app.avisar(err.code === err.PERMISSION_DENIED
      ? 'Sin permiso para usar el GPS. Actívalo en los ajustes del navegador.'
      : 'No se pudo obtener tu ubicación. Intenta de nuevo.');
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 });
}

/* ---------- Inicio ---------- */

export function initSecciones(callback, funciones = {}) {
  if (callback) alCambiar = callback;
  app = { ...app, ...funciones };

  for (const b of document.querySelectorAll('.tabbar-item')) {
    b.addEventListener('click', () => mostrarSeccion(b.dataset.section));
  }
  const toque = contadorDeToques();
  document.querySelector('.tabbar-item[data-section="territorios"]').addEventListener('click', (e) => {
    if (conNoEnCasa || !toque(e.timeStamp)) return;
    mostrarNoEnCasa(true);
    app.avisar('Se activó «No en casa».');
  });
  // Menú con los números de los territorios (como el de "No en casa").
  const menu = $('#terrPickDialog');
  $('#terrPickBtn').addEventListener('click', () => {
    renderGrilla();
    menu.showModal();
    menu.querySelector('.elegido')?.scrollIntoView({ block: 'center' });
  });
  menu.addEventListener('click', (e) => {
    if (e.target === menu) menu.close();
  });
  $('#terrGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-terr]');
    if (!btn) return;
    menu.close();
    elegirTerritorio(btn.dataset.terr);
  });
  $('#terrSel').addEventListener('click', (e) => {
    const casa = e.target.closest('[data-ir-casa]');
    if (casa) {
      app.irACasa(casa.dataset.irCasa);
      return;
    }
    if (e.target.closest('[data-cerrar-casa]')) {
      soltarCasa();
      renderElegido();
      return;
    }
    if (e.target.closest('[data-cerrar]')) {
      elegirTerritorio('');
      return;
    }
    if (e.target.closest('[data-encuadrar]')) {
      if (elegido) acercarA(elegido);
      return;
    }
    if (e.target.closest('[data-ver-todos]')) {
      verTodos();
      return;
    }
    const btn = e.target.closest('[data-trabajar]');
    if (!btn || !DISPONIBLES.includes(btn.dataset.trabajar)) return;
    app.elegir(btn.dataset.trabajar);
    mostrarSeccion('no-en-casa');
  });

  // Un archivo recibido desde WhatsApp se importa en "No en casa": hay que mostrarla.
  const recibido = new URLSearchParams(location.search).has('compartido');
  if (recibido || noEnCasaVisible({
    guardado: localStorage.getItem(CLAVE_NO_EN_CASA),
    territorio: app.actual(),
    nombre: localStorage.getItem('nt.publisherName'),
  })) mostrarNoEnCasa(true);
  else aplicarNoEnCasa();

  seccion = seccionInicial();
  mostrarSeccion(seccion);
}

// Para volver a dibujar la sección cuando cambian los datos (por ejemplo, al importar un archivo).
export function actualizarTerritorios() {
  if (seccion === 'territorios' && mapa) {
    renderGrilla();
    renderElegido();
    pintarMapa();
    pintarCasas();
  }
}
