# Dibuja los íconos de Territorio Nuevo: fondo verde, mapa plegado dividido en territorios y pin naranja.
# Ejecutar con: python tools/hacer-iconos.py icons   (necesita Pillow). Después sube VERSION en sw.js.
import math, sys
from PIL import Image, ImageDraw

SALIDA = sys.argv[1]
SS = 4                       # sobremuestreo para bordes suaves
VERDE = (15, 118, 88)        # fondo
VERDE_LINEA = (120, 190, 160)
PANEL = (255, 255, 255)
PANEL_MEDIO = (226, 242, 235)
NARANJA = (232, 96, 60)

def dibujar(tam, escala=1.0, redondeo=0.22, fondo_completo=False):
    W = 512 * SS
    im = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if fondo_completo:
        d.rectangle([0, 0, W, W], fill=VERDE)
    else:
        d.rounded_rectangle([0, 0, W - 1, W - 1], radius=int(W * redondeo), fill=VERDE)

    # Coordenadas en un lienzo de 512, escaladas alrededor del centro.
    def p(x, y):
        return ((256 + (x - 256) * escala) * SS, (256 + (y - 256) * escala) * SS)
    def poly(pts, **kw):
        d.polygon([p(*q) for q in pts], **kw)
    # Las divisiones se dibujan aparte y se recortan con la forma del mapa.
    lineas = Image.new('L', (W, W), 0)
    dl = ImageDraw.Draw(lineas)
    forma = Image.new('L', (W, W), 0)
    df = ImageDraw.Draw(forma)
    def linea(pts, ancho):
        dl.line([p(*q) for q in pts], fill=255, width=int(ancho * escala * SS), joint='curve')

    # Mapa plegado en tres paneles.
    top, bot, sk = 214, 424, 26
    xs = [96, 192, 320, 416]
    paneles = [
        ([(xs[0], top + sk), (xs[1], top), (xs[1], bot - sk), (xs[0], bot)], PANEL),
        ([(xs[1], top), (xs[2], top + sk), (xs[2], bot), (xs[1], bot - sk)], PANEL_MEDIO),
        ([(xs[2], top + sk), (xs[3], top), (xs[3], bot - sk), (xs[2], bot)], PANEL),
    ]
    for pts, color in paneles:
        poly(pts, fill=color)
        df.polygon([p(*q) for q in pts], fill=255)

    # Divisiones de territorios sobre el mapa.
    linea([(xs[0] - 10, 333), (xs[1], 307), (xs[2], 333), (xs[3] + 10, 307)], 9)
    linea([(150, top - 20), (150, bot + 20)], 9)
    linea([(368, top - 20), (368, bot + 20)], 9)
    linea([(256, 320), (256, bot + 20)], 9)
    from PIL import ImageChops
    im.paste(VERDE_LINEA, (0, 0), ImageChops.multiply(lineas, forma))

    # Pin.
    cx, cy, r, tip = 256, 196, 72, 352
    dist = tip - cy
    ang = math.asin(r / dist)
    a1 = math.pi / 2 - ang
    tang = [(cx + r * math.cos(a1), cy + r * math.sin(a1)), (cx - r * math.cos(a1), cy + r * math.sin(a1))]
    # Borde verde alrededor del pin para separarlo del mapa.
    borde = 10
    rb = r + borde
    angb = math.asin(rb / (dist + borde * 1.6))
    a1b = math.pi / 2 - angb
    poly([(cx + rb * math.cos(a1b), cy + rb * math.sin(a1b)), (cx, tip + borde * 1.6), (cx - rb * math.cos(a1b), cy + rb * math.sin(a1b))], fill=VERDE)
    x0, y0 = p(cx - rb, cy - rb); x1, y1 = p(cx + rb, cy + rb)
    d.ellipse([x0, y0, x1, y1], fill=VERDE)
    poly([tang[0], (cx, tip), tang[1]], fill=NARANJA)
    x0, y0 = p(cx - r, cy - r); x1, y1 = p(cx + r, cy + r)
    d.ellipse([x0, y0, x1, y1], fill=NARANJA)
    ri = 28
    x0, y0 = p(cx - ri, cy - ri); x1, y1 = p(cx + ri, cy + ri)
    d.ellipse([x0, y0, x1, y1], fill=PANEL)

    return im.resize((tam, tam), Image.LANCZOS)

dibujar(512).save(f'{SALIDA}/icon-512.png')
dibujar(192).save(f'{SALIDA}/icon-192.png')
dibujar(32, escala=1.08, redondeo=0.2).save(f'{SALIDA}/favicon-32.png')
# Maskable: el dibujo dentro de la zona segura (círculo del 80 %), fondo hasta el borde.
dibujar(512, escala=0.78, fondo_completo=True).save(f'{SALIDA}/maskable-512.png')
# iPhone redondea las esquinas solo: fondo completo y sin transparencia.
dibujar(180, escala=0.92, fondo_completo=True).convert('RGB').save(f'{SALIDA}/apple-touch-icon.png')
print('listo')
