# dessine l'icône de l'appli dans toutes ses tailles (pip install pillow numpy fonttools brotli)
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont
import numpy as np, os, io
ICI = os.path.dirname(os.path.abspath(__file__)); R = ICI + "/res/"; P = ICI + "/../public/appli/"; N = 1024
POLICE = io.BytesIO(); _f = TTFont(ICI + "/../public/fonts/bagel-fat-one-latin-400-normal.woff2"); _f.flavor = None; _f.save(POLICE)
def police(taille): POLICE.seek(0); return ImageFont.truetype(POLICE, taille)
def fond():
    y, x = np.mgrid[:N, :N] / N; g = np.zeros((N, N, 3), np.float32); a, b = np.array([122, 72, 232.]), np.array([34, 22, 84.]); t = np.clip(((x - .5) ** 2 + (y - .32) ** 2) ** .5 * 1.25, 0, 1)[..., None]; g = a * (1 - t) + b * t; an = np.arctan2(y - .5, x - .5); g += 16 * (np.sin(an * 12) > 0)[..., None] * (1 - t); return Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)).convert("RGBA")
def devant(e=1.):
    im = Image.new("RGBA", (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = N / 2; r = lambda k: k * N * e
    def el(cx, cy, a, b, f): d.ellipse([cx - a, cy - b, cx + a, cy + b], fill=f)
    om = Image.new("RGBA", (N, N), (0, 0, 0, 0)); ImageDraw.Draw(om).ellipse([c - r(.30), c + r(.06), c + r(.30), c + r(.32)], fill=(0, 0, 0, 150)); im.alpha_composite(om.filter(ImageFilter.GaussianBlur(26))); d = ImageDraw.Draw(im)
    el(c, c + r(.115), r(.300), r(.165), (120, 128, 146)); el(c, c + r(.085), r(.300), r(.165), (240, 243, 248)); el(c, c + r(.080), r(.262), r(.138), (34, 36, 46)); el(c, c + r(.060), r(.238), r(.130), (150, 20, 24))
    d.rectangle([c - r(.238), c - r(.030), c + r(.238), c + r(.060)], fill=(176, 24, 28)); el(c, c - r(.035), r(.238), r(.150), (255, 66, 54)); hl = Image.new("RGBA", (N, N), (0, 0, 0, 0)); ImageDraw.Draw(hl).ellipse([c - r(.185), c - r(.165), c + r(.075), c - r(.070)], fill=(255, 255, 255, 105)); im.alpha_composite(hl.filter(ImageFilter.GaussianBlur(12))); d = ImageDraw.Draw(im)
    f = police(int(r(.215))); d.text((c, c - r(.255)), "GUZ", font=f, fill="white", anchor="mm", stroke_width=int(r(.018)), stroke_fill=(42, 24, 98)); return im
F, D = fond(), devant(.86); plein = F.copy(); plein.alpha_composite(devant(1.16).transform((N, N), Image.AFFINE, (1, 0, 0, 0, 1, -30)))
for n, k in (("mdpi", 1), ("hdpi", 1.5), ("xhdpi", 2), ("xxhdpi", 3), ("xxxhdpi", 4)):
    q = int(48 * k); m = Image.new("L", (N, N), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, N - 1, N - 1], int(N * .22), fill=255); z = plein.copy(); z.putalpha(m); z.resize((q, q), Image.LANCZOS).save(R + "mipmap-%s/icone.png" % n); g = int(108 * k); F.resize((g, g), Image.LANCZOS).convert("RGB").save(R + "mipmap-%s/icone_fond.png" % n); D.resize((g, g), Image.LANCZOS).save(R + "mipmap-%s/icone_devant.png" % n)
for q in (180, 192, 512): plein.convert("RGB").resize((q, q), Image.LANCZOS).save(P + "icone-%d.png" % q)
