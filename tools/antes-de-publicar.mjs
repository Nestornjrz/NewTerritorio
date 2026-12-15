// Revisión antes de publicar: corre las pruebas y verifica que se subió VERSION en sw.js
// cuando cambió algún archivo de la app (si no, los celulares no se enteran de la versión nueva).
// También revisa que los .js, .css y .html de la app estén en la lista SHELL del service worker
// (si falta uno, la app no funciona sin internet).
//
// Uso:
//   node tools/antes-de-publicar.mjs
//       Revisa ahora y muestra el resultado.
//   node tools/antes-de-publicar.mjs --hook
//       Como hook de Claude Code (.claude/settings.json, PreToolUse): lee el comando por stdin y
//       solo revisa si es un `git commit` o `git push`. Si algo falla, sale con código 2 y bloquea.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

// Archivos que no son de la app: cambiarlos no obliga a subir VERSION.
const NO_ES_APP = /^(tests\/|tools\/|\.claude\/|\.github\/|README\.md$|CLAUDE\.md$|AGENTS\.md$|\.gitignore$|\.nojekyll$)/;

// Solo con --hook se lee stdin: a mano, stdin puede quedar abierto y la espera no terminaría.
function leerComando() {
  try {
    return JSON.parse(readFileSync(0, 'utf8')).tool_input?.command ?? '';
  } catch {
    return '';
  }
}

const git = (...args) => execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8' }).trim();
const version = (texto) => texto.match(/const VERSION = '([^']+)'/)?.[1];

function revisarPruebas() {
  const archivos = readdirSync(join(RAIZ, 'tests')).filter((f) => f.endsWith('.test.mjs')).map((f) => join('tests', f));
  const r = spawnSync(process.execPath, ['--test', ...archivos], { cwd: RAIZ, encoding: 'utf8' });
  if (r.status === 0) return null;
  const fallas = (r.stdout + r.stderr).split('\n').filter((l) => /^not ok|error:|# fail/.test(l.trim())).slice(0, 15);
  return `Fallan las pruebas (node --test tests/*.test.mjs):\n${fallas.join('\n')}`;
}

function revisarVersion() {
  try {
    git('rev-parse', '--verify', '--quiet', 'origin/main');
  } catch {
    return null; // sin origin/main no hay con qué comparar
  }
  // Lo que se va a publicar respecto de lo publicado: commits sin subir, cambios sin commit y archivos nuevos.
  const cambiados = [
    ...git('diff', '--name-only', 'origin/main').split('\n'),
    ...git('ls-files', '--others', '--exclude-standard').split('\n'),
  ].filter(Boolean);
  const deApp = [...new Set(cambiados)].filter((f) => !NO_ES_APP.test(f));
  if (!deApp.length) return null;
  const publicada = version(git('show', 'origin/main:sw.js'));
  const actual = version(readFileSync(join(RAIZ, 'sw.js'), 'utf8'));
  if (actual && actual !== publicada) return null;
  return `Cambiaron archivos de la app (${deApp.slice(0, 5).join(', ')}${deApp.length > 5 ? '…' : ''}) ` +
    `pero VERSION en sw.js sigue en '${actual}', igual que lo publicado. Súbela (por ejemplo a 'v${Number(String(actual).replace(/\D/g, '')) + 1}').`;
}

function revisarShell() {
  const sw = readFileSync(join(RAIZ, 'sw.js'), 'utf8');
  const enShell = new Set([...sw.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]));
  const deberian = [
    ...readdirSync(RAIZ).filter((f) => f.endsWith('.html')),
    ...readdirSync(join(RAIZ, 'js')).filter((f) => f.endsWith('.js')).map((f) => `js/${f}`),
    ...readdirSync(join(RAIZ, 'css')).filter((f) => f.endsWith('.css')).map((f) => `css/${f}`),
  ];
  const faltan = deberian.filter((f) => !enShell.has(f));
  return faltan.length ? `Faltan en la lista SHELL de sw.js (la app no los tendría sin internet): ${faltan.join(', ')}` : null;
}

const esHook = process.argv.includes('--hook');
const comando = esHook ? leerComando() : '';
if (esHook && !/\bgit(\s+-[Cc]\s+\S+)*\s+(commit|push)\b/.test(comando)) process.exit(0);

if (!existsSync(join(RAIZ, 'sw.js'))) process.exit(0);
const problemas = [revisarPruebas(), revisarVersion(), revisarShell()].filter(Boolean);
if (problemas.length) {
  console.error(`No se puede publicar todavía:\n\n- ${problemas.join('\n\n- ')}`);
  process.exit(2);
}
if (!esHook) console.log('Todo en orden: pruebas, VERSION y lista SHELL.');
