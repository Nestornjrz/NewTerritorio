// Datos de la sección "Territorios": los territorios nuevos de Los Manantiales.
// Los contornos están en js/perimetros-data.js (salen del mapa de Google My Maps).
// Para marcar o desmarcar un territorio cedido, cambia la lista CEDIDOS y publica.

// Mapa de Google My Maps con la división nueva. De aquí salen los contornos.
export const MAPA_ID = '18MYtisruoI3I8d7hBu72OA1J8UmKwGk';

export const CANTIDAD = 86;

export const CEDIDOS = [];

// Enlace al mapa de Google My Maps, centrado en un punto si se da.
export function mapsUrl(centro = null, zoom = 17) {
  const base = `https://www.google.com/maps/d/u/0/viewer?mid=${MAPA_ID}`;
  if (!centro) return base;
  const [lat, lng] = centro;
  return `${base}&ll=${lat.toFixed(6)}%2C${lng.toFixed(6)}&z=${zoom}`;
}

export const TERRITORIOS = Array.from({ length: CANTIDAD }, (_, i) => i + 1).map((n) => ({
  n,
  cedido: CEDIDOS.includes(n),
}));

// Territorios que se pueden elegir para guardar ubicaciones (los no cedidos),
// como texto: así se guardan en cada ubicación.
export const DISPONIBLES = TERRITORIOS.filter((t) => !t.cedido).map((t) => String(t.n));

export function territorio(n) {
  const num = Number(n);
  return TERRITORIOS.find((t) => t.n === num) || null;
}

export function titulo(n) {
  return `Territorio ${n}`;
}

// 01, 02… 86.
export function numeroCorto(n) {
  return String(n).padStart(2, '0');
}

// Qué territorios imprimir: "5, 12-20" → [5, 12, 13, …, 20]. Vacío o "todos" → los 86.
// Lo que no es un número de territorio se ignora.
export function leerRangos(texto) {
  const limpio = String(texto || '').trim().toLowerCase().replace(/\s*-\s*/g, '-');
  if (!limpio || limpio === 'todos' || limpio === 'todas') return TERRITORIOS.map((t) => t.n);
  const nums = new Set();
  for (const parte of limpio.split(/[\s,;]+/).filter(Boolean)) {
    const m = parte.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) continue;
    let a = Number(m[1]);
    let b = Number(m[2] ?? m[1]);
    if (a > b) [a, b] = [b, a];
    for (let n = Math.max(1, a); n <= Math.min(CANTIDAD, b); n++) nums.add(n);
  }
  return [...nums].sort((x, y) => x - y);
}

// Las tarjetas se imprimen de a pares en cada hoja A4 (1 con 2, 3 con 4…): elegir uno trae también
// su par. Devuelve las hojas: [[1, 2], [5, 6]…], en orden.
export function hojasDePares(nums) {
  const impares = new Set(nums.filter((n) => n >= 1 && n <= CANTIDAD).map((n) => (n % 2 ? n : n - 1)));
  return [...impares].sort((x, y) => x - y).map((a) => (a + 1 <= CANTIDAD ? [a, a + 1] : [a]));
}
