// Herramientas para probar la app en Chrome sin ventana, con el tamaño de un celular.
// Usa el protocolo de depuración de Chrome (CDP) directamente: no necesita instalar nada con npm.
//
//   const srv = await servidor();                   // sirve la carpeta del repositorio
//   const ch = await abrirChrome({ ancho: 343 });   // 343 px: el celular de Nestor
//   await ch.ir(srv.url);
//   console.log(await ch.ev('document.title'));
//   await ch.foto('carpeta/inicio.png');
//   await ch.cerrar(); srv.close();
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

// Servidor estático de la carpeta del repositorio, en un puerto libre de localhost.
export function servidor(raiz = RAIZ) {
  const srv = createServer((req, res) => {
    let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (ruta.endsWith('/')) ruta += 'index.html';
    const archivo = normalize(join(raiz, ruta));
    if (!archivo.startsWith(normalize(raiz)) || !existsSync(archivo) || statSync(archivo).isDirectory()) {
      res.writeHead(404).end('No existe');
      return;
    }
    res.writeHead(200, { 'Content-Type': TIPOS[extname(archivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(readFileSync(archivo));
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => {
    srv.url = `http://localhost:${srv.address().port}/`;
    ok(srv);
  }));
}

function rutaChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const opciones = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  const ruta = opciones.find((r) => existsSync(r));
  if (!ruta) throw new Error('No encontré Chrome. Indica dónde está con la variable CHROME.');
  return ruta;
}

// Abre Chrome sin ventana con un perfil nuevo (sin datos guardados) y lo maneja por CDP.
export async function abrirChrome({ ancho = 343, alto = 760 } = {}) {
  const perfil = mkdtempSync(join(tmpdir(), 'nt-chrome-'));
  const proc = spawn(rutaChrome(), ['--headless=new', '--disable-gpu', '--no-first-run',
    `--user-data-dir=${perfil}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });

  // Chrome escribe el puerto que eligió en DevToolsActivePort.
  const archivoPuerto = join(perfil, 'DevToolsActivePort');
  for (let i = 0; i < 80 && !existsSync(archivoPuerto); i++) await esperar(100);
  const puerto = readFileSync(archivoPuerto, 'utf8').split('\n')[0];
  let paginas = [];
  for (let i = 0; i < 40 && !paginas.some((p) => p.type === 'page'); i++) {
    try { paginas = await (await fetch(`http://127.0.0.1:${puerto}/json`)).json(); } catch { /* todavía no */ }
    if (!paginas.some((p) => p.type === 'page')) await esperar(150);
  }
  const ws = new WebSocket(paginas.find((p) => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));

  let id = 0;
  const pendientes = new Map();
  const errores = []; // errores de JavaScript y console.error de la página
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pendientes.has(m.id)) {
      pendientes.get(m.id)(m);
      pendientes.delete(m.id);
    }
    if (m.method === 'Runtime.exceptionThrown') {
      errores.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errores.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
    }
  });
  const enviar = (method, params = {}) => new Promise((r) => {
    const i = ++id;
    pendientes.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });

  await enviar('Runtime.enable');
  await enviar('Page.enable');
  await enviar('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: true });

  return {
    enviar,
    errores,
    // Evalúa una expresión en la página y devuelve su valor (espera las promesas).
    async ev(expr) {
      const r = await enviar('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) throw new Error(`${expr}\n→ ${r.result.exceptionDetails.exception?.description}`);
      return r.result?.result?.value;
    },
    async clic(selector, ms = 600) {
      const ok = await this.ev(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return false; e.click(); return true; })()`);
      if (!ok) throw new Error(`No encontré ${selector}`);
      await esperar(ms);
    },
    async ir(url, ms = 3000) {
      await enviar('Page.navigate', { url });
      await esperar(ms);
    },
    async foto(archivo) {
      const r = await enviar('Page.captureScreenshot');
      writeFileSync(archivo, Buffer.from(r.result.data, 'base64'));
    },
    async cerrar() {
      ws.close();
      proc.kill();
      await esperar(300);
      try { rmSync(perfil, { recursive: true, force: true }); } catch { /* Chrome todavía lo usa */ }
    },
  };
}
