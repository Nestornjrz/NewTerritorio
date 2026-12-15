# Manzanas de los territorios: corta cada territorio por las calles de OpenStreetMap, numera las
# manzanas en zigzag desde el noroeste (la primera fila de oeste a este, la siguiente de vuelta…)
# y nombra las esquinas a, b, c… en sentido horario, empezando por la esquina noroeste.
# Dibuja también la tarjeta S-12-S de cada territorio.
#
# Uso (desde la carpeta del repositorio; necesita Python con shapely: pip install shapely):
#   python tools/manzanas.py 42 43
#       Publica esos territorios (y solo esos): escribe js/manzanas-data.js y tarjetas/terr-N.svg.
#       Pon siempre la lista completa de los territorios revisados.
#   python tools/manzanas.py --prueba carpeta 32
#       No toca la app: deja en la carpeta la tarjeta (SVG) y un KML para revisar en My Maps.
#   --kml archivo.kml   Lee «Calles que faltan» de ese archivo en vez de bajar el mapa de My Maps.
# Además lee siempre tools/divisiones.kml (las divisiones sacadas de las tarjetas viejas).
#
# Calles que faltan: OpenStreetMap no tiene todas las calles ni los pasillos. Las que falten se
# dibujan como líneas en la capa «Calles que faltan» del mapa de My Maps de los territorios; esta
# herramienta las baja y corta las manzanas también con ellas. Si el nombre de la línea dice
# «pasillo», corta como un pasillo (más angosto); si dice «límite», divide manzanas sin ser calle
# (límite de terreno: en la tarjeta es una línea negra fina, como en las tarjetas viejas); si tiene
# un nombre propio, sale en la tarjeta.
# Después de publicar: corre las pruebas (node --test tests/*.test.mjs), sube VERSION en sw.js y publica.
import json, math, re, sys, statistics, time, urllib.parse, urllib.request
from datetime import date
from html import escape
from pathlib import Path
from shapely.geometry import Polygon, LineString, Point, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union, nearest_points, polylabel

RAIZ = Path(__file__).resolve().parent.parent
args = sys.argv[1:]
PRUEBA = KML = None
while args[:1] in (['--prueba'], ['--kml']):
    if args[0] == '--prueba':
        PRUEBA = Path(args[1])
    else:
        KML = Path(args[1])
    args = args[2:]
TERRS = [str(int(a)) for a in args]
if not TERRS:
    sys.exit('Indica los territorios. Ejemplo: python tools/manzanas.py 42 43')

# ---------- Proyección local en metros ----------
LAT0, LNG0 = -25.372, -57.47
KX = 111320 * math.cos(math.radians(LAT0))
KY = 110574

def a_m(lat, lng):
    return ((lng - LNG0) * KX, (lat - LAT0) * KY)

def a_ll(x, y):
    return (LAT0 + y / KY, LNG0 + x / KX)

# ---------- Datos ----------
txt = (RAIZ / 'js' / 'perimetros-data.js').read_text(encoding='utf8')
PERIM = {m.group(1): json.loads(m.group(2)) for m in re.finditer(r'^  (\d+): (\[\[.*\]\]),$', txt, re.M)}
POLY = {t: Polygon([a_m(*p) for p in pts]).buffer(0) for t, pts in PERIM.items()}
for t in TERRS:
    if t not in POLY:
        sys.exit(f'El territorio {t} no tiene perímetro en js/perimetros-data.js.')

def bajar_calles():
    """Calles de OpenStreetMap alrededor de los territorios pedidos (Overpass, con reintentos)."""
    pts = [p for t in TERRS for p in PERIM[t]]
    m = 0.004  # unos 400 m de margen, para dibujar los alrededores en la tarjeta
    s, n = min(p[0] for p in pts) - m, max(p[0] for p in pts) + m
    w, e = min(p[1] for p in pts) - m, max(p[1] for p in pts) + m
    q = f'[out:json][timeout:90];way["highway"]({s},{w},{n},{e});out geom tags;'
    espera = 15
    for intento in range(6):
        try:
            req = urllib.request.Request('https://overpass-api.de/api/interpreter',
                                         data=urllib.parse.urlencode({'data': q}).encode(),
                                         headers={'User-Agent': 'territorio-nuevo-manzanas/1.0'})
            return json.load(urllib.request.urlopen(req, timeout=120))['elements']
        except Exception as ex:
            print(f'OpenStreetMap no respondió ({ex}). Reintento en {espera} s…')
            time.sleep(espera)
            espera *= 2
    sys.exit('No se pudieron bajar las calles de OpenStreetMap. Intenta más tarde.')

# Medio ancho de la calle (m) según el tipo. Estas calles cortan las manzanas.
ANCHO = {'primary': 9, 'secondary': 8, 'tertiary': 7, 'unclassified': 6, 'residential': 5.5,
         'living_street': 4.5, 'pedestrian': 4, 'track': 4, 'service': 4}
SERVICE_NO = {'parking_aisle', 'driveway', 'parking', 'drive-through'}
PASILLO = {'path', 'footway', 'cycleway', 'steps'}

calles, pasillos = [], []
cuenta_nodos = {}
for w in bajar_calles():
    tg = w.get('tags', {})
    hw = tg.get('highway')
    geom = [(g['lat'], g['lon']) for g in w.get('geometry', [])]
    if len(geom) < 2:
        continue
    linea = LineString([a_m(*p) for p in geom])
    if hw in ANCHO and not (hw == 'service' and tg.get('service') in SERVICE_NO):
        calles.append({'linea': linea, 'hw': ANCHO[hw], 'nombre': tg.get('name'), 'tipo': hw})
        for p in set((round(a, 7), round(b, 7)) for a, b in geom):
            cuenta_nodos[p] = cuenta_nodos.get(p, 0) + 1
    elif hw in PASILLO or (hw == 'service' and tg.get('service') in {'driveway'}):
        pasillos.append(linea)

# Cruces de calles: nodos compartidos por dos o más calles.
CRUCES = [Point(a_m(*p)) for p, n in cuenta_nodos.items() if n >= 2]

# ---------- Calles que faltan (capa de My Maps) ----------
CAPA_FALTAN = 'calles que faltan'
NOMBRE_GENERICO = re.compile(r'^(linea|line|sin titulo|untitled|calle|pasillo|limite)?\s*\d*$')
# Medio ancho del corte de un límite de terreno (no es calle: apenas separa las manzanas).
ANCHO_LIMITE = 0.5

def tipo_de(nombre):
    if 'limite' in nombre:
        return 'limite'
    return 'pasillo' if 'pasillo' in nombre else 'faltante'

def sin_acentos(texto):
    import unicodedata
    texto = unicodedata.normalize('NFD', texto or '')
    return ''.join(ch for ch in texto if unicodedata.category(ch) != 'Mn').lower().strip()

def bajar_kml():
    if KML:
        return KML.read_bytes()
    mid = re.search(r"MAPA_ID = '([^']+)'", (RAIZ / 'js' / 'territorios-data.js').read_text(encoding='utf8')).group(1)
    url = f'https://www.google.com/maps/d/kml?mid={mid}&forcekml=1'
    for intento in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'territorio-nuevo-manzanas/1.0'})
            return urllib.request.urlopen(req, timeout=60).read()
        except Exception as ex:
            print(f'My Maps no respondió ({ex}). Reintento…')
            time.sleep(5)
    sys.exit('No se pudo bajar el mapa de My Maps (capa «Calles que faltan»).')

# Divisiones sacadas de las tarjetas de la app vieja, guardadas en el repositorio (mismo formato que la
# capa de My Maps, para poder importarlas allí). Se suman a las de My Maps: si algún día se importan
# a la capa, hay que borrar de este archivo las que se importaron, para no tenerlas dos veces.
DIVISIONES = Path(__file__).with_name('divisiones.kml')

def lineas_que_faltan():
    """Líneas de la capa «Calles que faltan» (My Maps) y de tools/divisiones.kml: [(nombre, [(lat, lng)…])]."""
    salida = [(n, pts, False) for n, pts in leer_lineas(bajar_kml())]
    if DIVISIONES.exists():
        propias = leer_lineas(DIVISIONES.read_bytes())
        print(f'Divisiones de {DIVISIONES.name}: {len(propias)} líneas')
        salida += [(n, pts, True) for n, pts in propias]
    return salida

def leer_lineas(texto):
    import xml.etree.ElementTree as ET
    raiz = ET.fromstring(texto)
    ns = {'k': 'http://www.opengis.net/kml/2.2'}
    salida = []
    for carpeta in raiz.iter('{http://www.opengis.net/kml/2.2}Folder'):
        nombre = sin_acentos(carpeta.findtext('k:name', '', ns)).strip('«»"\' ')
        if not nombre.startswith(CAPA_FALTAN):
            continue
        for pm in carpeta.iter('{http://www.opengis.net/kml/2.2}Placemark'):
            for ls in pm.iter('{http://www.opengis.net/kml/2.2}LineString'):
                pts = []
                for c in ls.findtext('k:coordinates', '', ns).split():
                    lng, lat = map(float, c.split(',')[:2])
                    pts.append((lat, lng))
                if len(pts) >= 2:
                    salida.append(((pm.findtext('k:name', '', ns) or '').strip(), pts))
    return salida

def ajustar_puntas(linea, otras):
    """Une las puntas de una línea dibujada a mano con la calle más cercana: la alarga hasta
    25 m si no llega, y le corta la cola si se pasó de la calle menos de 15 m."""
    pts = list(linea.coords)
    for fin in (0, -1):
        a, b = pts[fin], pts[1 if fin == 0 else -2]  # punta y el punto anterior
        largo = math.dist(a, b) or 1
        ux, uy = (a[0] - b[0]) / largo, (a[1] - b[1]) / largo
        # ¿Se pasó? Buscar el cruce con otra calle más cercano a la punta, a menos de 15 m.
        cruce = linea.intersection(otras)
        puntos = [g for g in getattr(cruce, 'geoms', [cruce]) if g.geom_type == 'Point']
        cerca = [g for g in puntos if 0.5 < g.distance(Point(a)) <= 15]
        if cerca:
            g = min(cerca, key=lambda g: g.distance(Point(a)))
            d = linea.project(g)
            corte = [q for q in pts if (linea.project(Point(q)) < d if fin == -1 else linea.project(Point(q)) > d)]
            if corte:  # en una línea muy corta podría no quedar nada: entonces no se corta
                pts = (corte + [(g.x, g.y)]) if fin == -1 else ([(g.x, g.y)] + corte)
                linea = LineString(pts)
                continue
        # ¿No llega? Alargar hasta tocar la calle (máximo 25 m).
        if Point(a).distance(otras) > 0.5:
            extension = LineString([a, (a[0] + ux * 25, a[1] + uy * 25)])
            toque = extension.intersection(otras)
            if not toque.is_empty:
                p, _ = nearest_points(toque, Point(a))
                pts = (pts + [(p.x, p.y)]) if fin == -1 else ([(p.x, p.y)] + pts)
                linea = LineString(pts)
    return linea

nuevas = []
CRUCES_SOLO = []  # cruces de las líneas de divisiones.kml: valen solo en sus territorios
for nombre, pts, propia in lineas_que_faltan():
    n = sin_acentos(nombre)
    tipo = tipo_de(n)
    linea = LineString([a_m(*p) for p in pts])
    nuevas.append({'linea': linea,
                   'hw': {'limite': ANCHO_LIMITE, 'pasillo': 3}.get(tipo, ANCHO['residential']),
                   'nombre': None if tipo == 'limite' or NOMBRE_GENERICO.match(n) else nombre,
                   'tipo': tipo,
                   # Las de divisiones.kml cortan solo los territorios por donde pasan (más de 3 m adentro):
                   # así no cambian las manzanas ni las esquinas de los vecinos ya publicados.
                   'solo': {t for t, P in POLY.items() if linea.intersection(P.buffer(-3)).length > 5} if propia else None})
for i, c in enumerate(nuevas):
    otras = unary_union([o['linea'] for o in calles] + [o['linea'] for j, o in enumerate(nuevas) if j != i])
    c['linea'] = ajustar_puntas(c['linea'], otras)
for i, c in enumerate(nuevas):
    otras = unary_union([o['linea'] for o in calles] + [o['linea'] for j, o in enumerate(nuevas) if j != i])
    cruce = c['linea'].intersection(otras)
    puntos = [g for g in getattr(cruce, 'geoms', [cruce]) if g.geom_type == 'Point']
    if c['solo'] is None:
        CRUCES += puntos
    else:
        CRUCES_SOLO.extend((g, c['solo']) for g in puntos)
calles += nuevas
n_lim = sum(c['tipo'] == 'limite' for c in nuevas)
print(f'Calles que faltan (My Maps y {DIVISIONES.name}): {len(nuevas)} líneas' + (f' ({n_lim} límites)' if n_lim else ''))
CRUCES_U = unary_union(CRUCES)

def cruces_de(t):
    propios = [g for g, solo in CRUCES_SOLO if t in solo]
    return unary_union([CRUCES_U] + propios) if propios else CRUCES_U

def corta_en(c, t):
    return c.get('solo') is None or t in c['solo']

# ---------- Manzanas ----------
def manzanas_de(t):
    terr = POLY[t]
    zona = terr.buffer(40)
    cortes = unary_union([c['linea'].buffer(c['hw']) for c in calles if c['linea'].intersects(zona) and corta_en(c, t)])
    piezas = terr.difference(cortes)
    piezas = [piezas] if piezas.geom_type == 'Polygon' else list(getattr(piezas, 'geoms', []))
    res = []
    for p in piezas:
        # Quitar tiras finas (borde del territorio que no sigue justo el centro de la calle).
        lim = p.buffer(-4, join_style=2).buffer(4, join_style=2)
        if not lim.within(terr.buffer(2)):  # en una punta muy aguda, la esquina en inglete sale del territorio
            lim = lim.intersection(p)
        partes = [lim] if lim.geom_type == 'Polygon' else list(getattr(lim, 'geoms', []))
        for q in partes:
            # Menos de 1500 m² no es una manzana: suele ser la isla dentro de un retorno o una rotonda.
            if q.is_empty or q.area < 1500:
                continue
            r = q.minimum_rotated_rectangle
            xs = list(r.exterior.coords)
            lados = sorted(math.dist(xs[i], xs[i + 1]) for i in range(2))
            if lados[0] < 15:
                continue
            res.append(q)
    return res

def numerar(bloques):
    if not bloques:
        return []
    info = [(b, polylabel(b, tolerance=1.0)) for b in bloques]
    alto = statistics.median(b.bounds[3] - b.bounds[1] for b in bloques)
    banda = max(0.55 * alto, 25)
    resto = sorted(info, key=lambda x: -x[1].y)
    filas = []
    while resto:
        arriba = resto[0][1].y
        fila = [x for x in resto if x[1].y >= arriba - banda]
        resto = [x for x in resto if x[1].y < arriba - banda]
        filas.append(fila)
    orden = []
    for i, fila in enumerate(filas):
        orden += sorted(fila, key=lambda x: x[1].x, reverse=bool(i % 2))
    return orden

def angulo_giro(p0, p1, p2):
    a1 = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
    a2 = math.atan2(p2[1] - p1[1], p2[0] - p1[0])
    return abs((a2 - a1 + math.pi) % (2 * math.pi) - math.pi)

def esquinas(b, cruces):
    anillo = list(orient(b.simplify(2.5), sign=-1.0).exterior.coords)[:-1]  # sentido horario
    n = len(anillo)
    cand = []
    for i in range(n):
        g = angulo_giro(anillo[i - 1], anillo[i], anillo[(i + 1) % n])
        if g > math.radians(30):
            cand.append((i, g))
    cerca = [i for i, g in cand if Point(anillo[i]).distance(cruces) <= 20]
    sel = cerca if len(cerca) >= 2 else sorted(i for i, g in sorted(cand, key=lambda x: -x[1])[:4])
    unicas = []
    for i in sel:
        if all(math.dist(anillo[i], anillo[j]) >= 18 for j in unicas):
            unicas.append(i)
    sel = unicas
    if not sel:
        return []
    minx, miny, maxx, maxy = b.bounds
    inicio = min(sel, key=lambda i: math.dist(anillo[i], (minx, maxy)))
    k = sel.index(inicio)
    sel = sel[k:] + sel[:k]
    adentro = b.buffer(-6)
    res = []
    for letra, i in zip('abcdefghij', sel):
        v = Point(anillo[i])
        if adentro.is_empty:
            c = b.centroid
            pos = Point(v.x + (c.x - v.x) * 0.3, v.y + (c.y - v.y) * 0.3)
        else:
            pos = nearest_points(adentro, v)[0]
        res.append({'letra': letra, 'vertice': v, 'pos': pos})
    return res

# ---------- Tarjeta (SVG) ----------
# La tarjeta impresa mide 15,5 × 9,5 cm (con título y pie): 2000 × 1226 guarda esa proporción.
W, H = 2000, 1226
MAPA = (30, 215, 1970, 1130)  # x0, y0, x1, y1

def fmt(v):
    return f'{v:.1f}'

def tarjeta(t, orden, todas_esq):
    terr = POLY[t]
    minx, miny, maxx, maxy = terr.bounds
    m = 45
    minx, miny, maxx, maxy = minx - m, miny - m, maxx + m, maxy + m
    aw, ah = MAPA[2] - MAPA[0], MAPA[3] - MAPA[1]
    s = min(aw / (maxx - minx), ah / (maxy - miny))
    ox = MAPA[0] + (aw - (maxx - minx) * s) / 2
    oy = MAPA[1] + (ah - (maxy - miny) * s) / 2
    # Lo que se ve del mapa, en metros.
    vista = box(minx - (ox - MAPA[0]) / s, miny - (MAPA[3] - oy - (maxy - miny) * s) / s,
                maxx + (MAPA[2] - ox - (maxx - minx) * s) / s, maxy + (oy - MAPA[1]) / s)

    def P(x, y):
        return (ox + (x - minx) * s, oy + (maxy - y) * s)

    def d_linea(g):
        partes = [g] if g.geom_type == 'LineString' else list(getattr(g, 'geoms', []))
        out = []
        for l in partes:
            if l.geom_type != 'LineString' or len(l.coords) < 2:
                continue
            pts = [P(*c) for c in l.coords]
            out.append('M' + ' L'.join(f'{fmt(x)} {fmt(y)}' for x, y in pts))
        return ' '.join(out)

    def d_poly(p):
        polys = [p] if p.geom_type == 'Polygon' else list(getattr(p, 'geoms', []))
        out = []
        for q in polys:
            for anillo in [q.exterior, *q.interiors]:
                pts = [P(*c) for c in anillo.coords]
                out.append('M' + ' L'.join(f'{fmt(x)} {fmt(y)}' for x, y in pts) + ' Z')
        return ' '.join(out)

    svg = []
    add = svg.append
    add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="Arial, Helvetica, sans-serif">')
    add('<defs><clipPath id="clip"><rect x="{}" y="{}" width="{}" height="{}"/></clipPath></defs>'.format(MAPA[0], MAPA[1], aw, ah))
    add(f'<rect width="{W}" height="{H}" fill="#fff"/>')
    # Encabezado
    add('<text x="1000" y="68" text-anchor="middle" font-family="Times New Roman, serif" font-weight="700" font-size="70">Tarjeta del mapa del territorio</text>')
    add('<text x="30" y="135" font-family="Times New Roman, serif" font-size="48">Localidad: Los Manantiales</text>')
    add(f'<text x="30" y="188" font-size="30">Actualizado: {date.today().strftime("%d/%m/%Y")}</text>')
    add(f'<text x="1970" y="180" text-anchor="end" font-family="Times New Roman, serif" font-weight="700" font-size="160">{int(t):02d}</text>')
    add(f'<text x="{1970 - 50 - 160 * 0.5 * len(str(int(t)).zfill(2))}" y="140" text-anchor="end" font-family="Times New Roman, serif" font-size="48">Terr. núm.</text>')

    add('<g clip-path="url(#clip)">')
    en_vista = [c for c in calles if c['linea'].intersects(vista) and c['tipo'] != 'limite']
    limites = [c for c in calles if c['tipo'] == 'limite' and c['linea'].intersects(vista)]
    # Calles: doble línea (borde negro y centro blanco).
    for c in en_vista:
        add(f'<path d="{d_linea(c["linea"])}" fill="none" stroke="#222" stroke-width="{fmt(2 * c["hw"] * s + 3)}" stroke-linejoin="round"/>')
    for c in en_vista:
        add(f'<path d="{d_linea(c["linea"])}" fill="none" stroke="#fff" stroke-width="{fmt(2 * c["hw"] * s)}" stroke-linejoin="round" stroke-linecap="round"/>')
    # Manzanas
    for b, _ in orden:
        add(f'<path d="{d_poly(b)}" fill="#cfcfcf" stroke="#222" stroke-width="2"/>')
    # Pasillos dentro del territorio
    for l in pasillos:
        g = l.intersection(terr.buffer(5))
        if not g.is_empty:
            add(f'<path d="{d_linea(g)}" fill="none" stroke="#222" stroke-width="7" stroke-linecap="butt"/>')
            add(f'<path d="{d_linea(g)}" fill="none" stroke="#fff" stroke-width="3.5"/>')
    # Límites de terreno entre manzanas: una línea negra, como en las tarjetas viejas.
    for c in limites:
        g = c['linea'].intersection(terr)
        if not g.is_empty:
            add(f'<path d="{d_linea(g)}" fill="none" stroke="#222" stroke-width="3" stroke-linecap="round"/>')
    # Calles del borde: banda gris con línea blanca discontinua, como en las tarjetas anteriores.
    borde = terr.exterior.buffer(14)
    for c in en_vista:
        g = c['linea'].intersection(borde)
        if g.is_empty or g.length < 15:
            continue
        add(f'<path d="{d_linea(g)}" fill="none" stroke="#9a9a9a" stroke-width="{fmt(2 * c["hw"] * s)}" stroke-linejoin="round"/>')
        add(f'<path d="{d_linea(g)}" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="22 14"/>')
    # Límite del territorio
    add(f'<path d="{d_poly(terr)}" fill="none" stroke="#000" stroke-width="2.5" stroke-dasharray="16 6 3 6"/>')

    # Números de las manzanas
    for i, (b, lab) in enumerate(orden, 1):
        r = b.boundary.distance(lab) * s
        fs = max(24, min(110, r * 1.25))
        x, y = P(lab.x, lab.y)
        add(f'<text x="{fmt(x)}" y="{fmt(y + fs * 0.35)}" text-anchor="middle" font-size="{fmt(fs)}">{i}</text>')
    # Letras de las esquinas
    for esq in todas_esq:
        for e in esq:
            x, y = P(e['pos'].x, e['pos'].y)
            add(f'<text x="{fmt(x)}" y="{fmt(y + 10)}" text-anchor="middle" font-size="30">{e["letra"]}</text>')

    ocupado = []  # rectángulos de las etiquetas ya puestas
    def libre(x, y, ancho, alto):
        r = box(x - ancho / 2, y - alto / 2, x + ancho / 2, y + alto / 2)
        if any(r.intersects(o) for o in ocupado):
            return False
        ocupado.append(r)
        return True
    for i, (b, lab) in enumerate(orden, 1):
        x, y = P(lab.x, lab.y)
        libre(x, y, 60, 60)

    # Nombres de calles (uno por nombre, en el tramo más largo que se ve).
    tramos = {}
    vista_int = vista.buffer(-30)
    for c in en_vista:
        if not c['nombre']:
            continue
        g = c['linea'].intersection(vista_int)
        partes = [g] if g.geom_type == 'LineString' else list(getattr(g, 'geoms', []))
        for l in partes:
            if l.geom_type == 'LineString' and l.length > tramos.get(c['nombre'], (0,))[0]:
                tramos[c['nombre']] = (l.length, l)
    for nombre, (largo, l) in tramos.items():
        fs = 28
        if largo * s < len(nombre) * fs * 0.55 + 20:
            continue
        medio = l.interpolate(0.5, normalized=True)
        a = l.interpolate(max(0, l.project(medio) - 5))
        bb = l.interpolate(min(l.length, l.project(medio) + 5))
        (x1, y1), (x2, y2) = P(a.x, a.y), P(bb.x, bb.y)
        ang = math.degrees(math.atan2(y2 - y1, x2 - x1))
        if ang > 90: ang -= 180
        if ang < -90: ang += 180
        x, y = P(medio.x, medio.y)
        largo_txt = len(nombre) * fs * 0.55
        if not libre(x, y, abs(math.cos(math.radians(ang))) * largo_txt + 30, abs(math.sin(math.radians(ang))) * largo_txt + 30):
            continue
        add(f'<text x="{fmt(x)}" y="{fmt(y)}" transform="rotate({fmt(ang)} {fmt(x)} {fmt(y)})" text-anchor="middle" dy="8" '
            f'font-size="{fs}" paint-order="stroke" stroke="#fff" stroke-width="5">{escape(nombre)}</text>')

    # Territorios vecinos
    for u, otro in POLY.items():
        if u == t or not otro.intersects(vista):
            continue
        pieza = otro.intersection(vista.buffer(-20)).difference(terr.buffer(45))
        if pieza.is_empty or pieza.area * s * s < 9000:
            continue
        if pieza.geom_type != 'Polygon':
            pieza = max(pieza.geoms, key=lambda g: g.area)
        p = polylabel(pieza, tolerance=1.0)
        x, y = P(p.x, p.y)
        if not libre(x, y, 230, 40):
            continue
        add(f'<text x="{fmt(x)}" y="{fmt(y + 10)}" text-anchor="middle" font-size="32" paint-order="stroke" stroke="#fff" stroke-width="6">Territorio {u}</text>')
    add('</g>')
    add(f'<rect x="{MAPA[0]}" y="{MAPA[1]}" width="{aw}" height="{ah}" fill="none" stroke="#000" stroke-width="2"/>')

    # Norte
    cx, cy = MAPA[2] - 75, MAPA[1] + 75
    add(f'<g><circle cx="{cx}" cy="{cy}" r="44" fill="#fff" stroke="#000" stroke-width="2"/>'
        f'<path d="M{cx} {cy - 36} L{cx + 14} {cy + 8} L{cx} {cy} L{cx - 14} {cy + 8} Z" fill="#000"/>'
        f'<text x="{cx}" y="{cy + 34}" text-anchor="middle" font-size="22" font-weight="700">N</text></g>')
    # Escala
    paso = next(v for v in (10, 20, 25, 50, 100, 200, 250, 500) if v * s >= 120)
    ex, ey = MAPA[0] + 30, MAPA[3] - 30
    add(f'<rect x="{ex - 8}" y="{ey - 36}" width="{paso * s + 16}" height="48" fill="#fff" opacity="0.85"/>'
        f'<path d="M{ex} {ey - 10} V{ey} H{fmt(ex + paso * s)} V{ey - 10}" fill="none" stroke="#000" stroke-width="3"/>'
        f'<text x="{ex}" y="{ey - 16}" font-size="26">{paso} m</text>')
    # Pie
    add('<text x="20" y="1172" font-size="34">Sírvase mantener esta tarjeta en el sobre. No la manche, marque ni doble. Cada vez que se haya trabajado completamente</text>')
    add('<text x="20" y="1212" font-size="34">el territorio, infórmelo al hermano que atiende los archivos de territorios.</text>')
    add('<text x="1980" y="1212" text-anchor="end" font-size="34">S-12-S</text>')
    add('</svg>')
    return '\n'.join(svg)

# ---------- Proceso ----------
def ll(pt):
    return [round(v, 6) for v in a_ll(pt.x, pt.y)]

datos, svgs, kml_folders = {}, {}, []
for t in TERRS:
    orden = numerar(manzanas_de(t))
    cruces = cruces_de(t)
    todas_esq = [esquinas(b, cruces) for b, _ in orden]
    datos[t] = [{
        'n': i,
        'contorno': [[round(v, 6) for v in a_ll(x, y)] for x, y in b.exterior.coords][:-1],
        'etiqueta': ll(lab),
        'esquinas': [{'letra': e['letra'], 'punto': ll(e['vertice']), 'etiqueta': ll(e['pos'])} for e in esq],
    } for i, ((b, lab), esq) in enumerate(zip(orden, todas_esq), 1)]
    svgs[t] = tarjeta(t, orden, todas_esq)
    cubierto = sum(b.area for b, _ in orden) / POLY[t].area
    print(f'Territorio {t}: {len(orden)} manzanas ({cubierto:.0%} del área); esquinas: '
          + ', '.join(f'{i}:{len(e)}' for i, e in enumerate(todas_esq, 1)))
    marcas = []
    for d in datos[t]:
        coords = ' '.join(f'{lng},{lat},0' for lat, lng in d['contorno'] + d['contorno'][:1])
        marcas.append(f'''      <Placemark>
        <name>T{t} · Manzana {d["n"]}</name>
        <styleUrl>#manzana</styleUrl>
        <Polygon><outerBoundaryIs><LinearRing><coordinates>{coords}</coordinates></LinearRing></outerBoundaryIs></Polygon>
      </Placemark>''')
    kml_folders.append(f'    <Folder>\n      <name>Territorio {t}</name>\n' + '\n'.join(marcas) + '\n    </Folder>')

if PRUEBA:
    PRUEBA.mkdir(parents=True, exist_ok=True)
    for t, svg in svgs.items():
        (PRUEBA / f'terr-{t}.svg').write_text(svg, encoding='utf8')
    (PRUEBA / 'manzanas.kml').write_text(f'''<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Manzanas (prueba)</name>
    <Style id="manzana"><LineStyle><color>ff333333</color><width>1.5</width></LineStyle><PolyStyle><color>66bdbdbd</color></PolyStyle></Style>
{chr(10).join(kml_folders)}
  </Document>
</kml>
''', encoding='utf8')
    (PRUEBA / 'manzanas.json').write_text(json.dumps(datos, ensure_ascii=False), encoding='utf8')
    print(f'Prueba guardada en {PRUEBA} (la app no cambió).')
    sys.exit(0)

carpeta = RAIZ / 'tarjetas'
carpeta.mkdir(exist_ok=True)
for viejo in carpeta.glob('terr-*.svg'):
    if viejo.stem.removeprefix('terr-') not in svgs:
        viejo.unlink()
for t, svg in svgs.items():
    (carpeta / f'terr-{t}.svg').write_text(svg, encoding='utf8', newline='\n')
lineas = [
    '// Manzanas de los territorios revisados: contorno, número y esquinas (a, b, c…).',
    '// Generado por tools/manzanas.py a partir de las calles de OpenStreetMap y de la capa «Calles que faltan» de My Maps: no lo edites a mano.',
    '// Cada punto es [latitud, longitud]. En cada esquina, "punto" es la esquina misma y "etiqueta"',
    '// dónde va la letra, un poco adentro de la manzana.',
    '',
    f"export const ACTUALIZADO = '{date.today().isoformat()}';",
    '',
    'export const MANZANAS = {',
    *[f'  {t}: {json.dumps(datos[t], separators=(",", ":"))},' for t in sorted(datos, key=int)],
    '};',
    '',
]
(RAIZ / 'js' / 'manzanas-data.js').write_text('\n'.join(lineas), encoding='utf8', newline='\n')
print(f'Publicados: {", ".join(sorted(datos, key=int))}. Corre las pruebas y sube VERSION en sw.js.')
