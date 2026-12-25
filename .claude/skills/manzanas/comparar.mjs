// Foto de la tarjeta actual (arriba) y la de prueba (abajo) de cada territorio, para compararlas.
// Uso: node .claude/skills/manzanas/comparar.mjs carpeta-de-prueba 42 43
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ, abrirChrome } from '../../../tools/probar/cdp.mjs';

const [carpeta, ...territorios] = process.argv.slice(2);
if (!territorios.length) {
  console.error('Uso: node .claude/skills/manzanas/comparar.mjs carpeta-de-prueba 42 43');
  process.exit(1);
}
const img = (archivo) => (existsSync(archivo)
  ? `<img style="width:100%;display:block" src="data:image/svg+xml;base64,${readFileSync(archivo).toString('base64')}">`
  : '<p>No hay tarjeta</p>');

const ch = await abrirChrome({ ancho: 1000, alto: 1290 });
try {
  for (const t of territorios) {
    const html = `<body style="margin:0;background:#fff;font:16px Arial"><b>Actual</b>${img(join(RAIZ, 'tarjetas', `terr-${t}.svg`))}<b>Prueba</b>${img(join(carpeta, `terr-${t}.svg`))}`;
    await ch.ev(`(async () => { document.documentElement.innerHTML = ${JSON.stringify(html)}; await Promise.all([...document.images].map((i) => i.decode())); })()`);
    const foto = join(carpeta, `comparar-${t}.png`);
    await ch.foto(foto);
    console.log(foto);
  }
} finally {
  await ch.cerrar();
}
