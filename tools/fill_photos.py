"""Remplit les zones vides des photos (écran, feuilles, cartes, pare-brise) avec les visuels Onze,
en respectant la perspective. Usage : python3 tools/fill_photos.py (après node tools/render.js)."""
import cv2
import numpy as np
from PIL import Image
from pathlib import Path

root = Path(__file__).resolve().parent.parent
tmp = root / 'tools/tmp'
ph = root / 'assets/photos'


def load_rgba(p):
    im = Image.open(p).convert('RGBA')
    return np.array(im).astype(np.float32) / 255.0


def fit(src, ratio, bg):
    """Place src (RGBA) au centre d'un canevas au ratio largeur/hauteur donné, fond bg."""
    h, w = src.shape[:2]
    if w / h > ratio:
        W, H = w, int(round(w / ratio))
    else:
        W, H = int(round(h * ratio)), h
    out = np.zeros((H, W, 4), np.float32)
    out[..., :3] = (np.array(bg, np.float32) / 255.0) if bg is not None else 0
    out[..., 3] = 1.0 if bg is not None else 0
    y, x = (H - h) // 2, (W - w) // 2
    a = src[..., 3:4]
    out[y:y + h, x:x + w, :3] = src[..., :3] * a + out[y:y + h, x:x + w, :3] * (1 - a)
    out[y:y + h, x:x + w, 3:4] = np.maximum(out[y:y + h, x:x + w, 3:4], a)
    return out


def warp(base, src, quad, shade=None, mask=None, alpha=1.0, ss=3):
    """Projette src (RGBA float) sur le quadrilatère quad (TL, TR, BR, BL) de base (RGB float)."""
    H, W = base.shape[:2]
    h, w = src.shape[:2]
    S = np.array([[0, 0], [w, 0], [w, h], [0, h]], np.float32)
    D = np.array(quad, np.float32) * ss
    M = cv2.getPerspectiveTransform(S, D)
    big = cv2.warpPerspective(src, M, (W * ss, H * ss), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    sm = cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA)
    rgb, a = sm[..., :3], sm[..., 3:4] * alpha
    if mask is not None:
        a = a * mask[..., None]
    if shade is not None:
        rgb = rgb * shade[..., None]
    return base * (1 - a) + np.clip(rgb, 0, 1) * a


def paper_shade(base, quad, lo=0.72, hi=1.04):
    """Ombrage de la feuille : luminance d'origine normalisée par le blanc de la feuille."""
    g = cv2.cvtColor((base * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
    m = np.zeros(g.shape, np.uint8)
    cv2.fillConvexPoly(m, np.array(quad, np.int32), 1)
    ref = np.percentile(g[m > 0], 90)
    g = cv2.GaussianBlur(g, (0, 0), 2.5)
    return np.clip(g / ref, lo, hi)


def bright_mask(base, quad, thr=180, grow=2):
    g = cv2.cvtColor((base * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
    m = np.zeros(g.shape, np.uint8)
    cv2.fillConvexPoly(m, np.array(quad, np.int32), 255)
    m = ((g > thr) & (m > 0)).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    if grow:
        m = cv2.dilate(m, np.ones((grow * 2 + 1, grow * 2 + 1), np.uint8))
    return cv2.GaussianBlur(m.astype(np.float32) / 255.0, (0, 0), 0.8)


def save(arr, name, q=80):
    Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8)).save(ph / name, quality=q, method=6)
    print(name, (ph / name).stat().st_size // 1024, 'Ko')


def restore_pins(out, orig, quad):
    """Remet les punaises colorées (très saturées) par-dessus le visuel."""
    hsv = cv2.cvtColor((orig * 255).astype(np.uint8), cv2.COLOR_RGB2HSV)
    m = np.zeros(hsv.shape[:2], np.uint8)
    cv2.fillConvexPoly(m, np.array(quad, np.int32), 1)
    k = ((hsv[..., 1] > 95) & (hsv[..., 2] > 50) & (m > 0)).astype(np.uint8) * 255
    k = cv2.morphologyEx(k, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    k = cv2.dilate(k, np.ones((5, 5), np.uint8))
    k = cv2.GaussianBlur(k.astype(np.float32) / 255.0, (0, 0), 1.2)[..., None]
    return out * (1 - k) + orig * k


# ---------- Téléphone : écran du détail d'un trajet ----------
img = np.array(Image.open(ph / 'telephone.webp').convert('RGB')).astype(np.float32) / 255
scr = load_rgba(tmp / 'screen2.png')
h, w = scr.shape[:2]
scr[int(h * .012):int(h * .056), int(w * .32):int(w * .68), :3] = np.array([244, 243, 238]) / 255  # retire l'îlot dessiné
scr[..., 3] = 1
q = [(876, 188), (1054, 175), (1071, 593), (890, 607)]
mask = bright_mask(img, q, thr=200, grow=1)
out = warp(img, scr, q, mask=mask)
save(out, 'telephone-onze.webp')

# ---------- Cartes : recto et verso ----------
img = np.array(Image.open(ph / 'cartes.webp').convert('RGB')).astype(np.float32) / 255
q1 = [(205, 245), (653, 244), (648, 520), (205, 501)]
q2 = [(811, 150), (1200, 348), (1088, 560), (686, 395)]
out = img
for qq, f in [(q1, 'carte-recto.png'), (q2, 'carte-verso.png')]:
    src = load_rgba(tmp / f); src[..., 3] = 1
    out = warp(out, src, qq, shade=paper_shade(img, qq, .7, 1.03), mask=bright_mask(img, qq, thr=170, grow=2))
save(out, 'cartes-onze.webp')


# ---------- Babillard : affiche Nuit et petits avis ----------
def board(name, outname, scale, main_poster):
    img = np.array(Image.open(ph / name if (ph / name).exists() else root / 'assets/mockups' / name).convert('RGB')).astype(np.float32) / 255
    S = lambda pts: [(x * scale[0], y * scale[1]) for x, y in pts]
    out = img
    jobs = []
    if main_poster:
        jobs.append((S([(555, 125), (829, 123), (828, 508), (557, 506)]), fit(load_rgba(tmp / main_poster), 272 / 381, (16, 20, 38)), True))
    jobs += [
        (S([(429, 541), (611, 536), (614, 651), (434, 658)]), fit(load_rgba(tmp / 'carte-recto.png'), 180 / 115, (255, 255, 255)), True),
        (S([(645, 539), (763, 537), (768, 703), (649, 706)]), fit(load_rgba(tmp / 'affiche-une-teinte.png'), 117 / 166, (255, 255, 255)), True),
        (S([(838, 501), (973, 511), (966, 717), (819, 703)]), fit(load_rgba(tmp / 'affiche-balise.png'), 140 / 205, (242, 80, 30)), True),
        (S([(852, 119), (949, 114), (961, 236), (862, 246)]), fit(load_rgba(tmp / 'vignette.png'), 97 / 124, None), False),
    ]
    for qq, src, opaque in jobs:
        if opaque:
            src[..., 3] = 1
        out = warp(out, src, qq, shade=paper_shade(img, qq, .62, 1.06), alpha=.97)
        out = restore_pins(out, img, qq)
    return out


save(board('babillard.webp', 'babillard-onze.webp', (1, 1), 'affiche-nuit.png'), 'babillard-onze.webp')
aff = board('affiches.webp', None, (1800 / 1376, 1005 / 768), None)
Image.fromarray((np.clip(aff, 0, 1) * 255).astype(np.uint8)).save(root / 'tools/tmp/affiches-rempli.webp', quality=80, method=6)
print('affiches rempli')

# ---------- Pare-brise : vignette vue de près ----------
img = np.array(Image.open(ph / 'parebrise3.webp').convert('RGB')).astype(np.float32) / 255
v = load_rgba(tmp / 'vignette.png')
q = [(862, 446), (985, 404), (1001, 503), (878, 547)]
tint = np.ones(img.shape[:2], np.float32) * 0.93
out = warp(img, v, q, shade=tint, alpha=.92)
save(out, 'parebrise-onze.webp')
