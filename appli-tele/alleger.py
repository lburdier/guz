#!/usr/bin/env python3
# Prépare les versions légères des images, des sons et des objets 3D pour l'appli de la télé. Ne refait que ce qui a changé.
#   python3 alleger.py <dossier du jeu> <dossier des voix> <sortie>
import io, json, os, struct, subprocess, sys
from multiprocessing import Pool
from PIL import Image
JEU, VOIX, S = [os.path.abspath(x) for x in sys.argv[1:4]]; P = os.path.join(JEU, 'public')
def frais(a, b): return os.path.exists(b) and os.path.getsize(b) > 0 and os.path.getmtime(b) >= os.path.getmtime(a)
def image(j):
    a, b, l, h, q, mode = j
    if frais(a, b): return 0
    os.makedirs(os.path.dirname(b), exist_ok=True); i = Image.open(a)
    if mode == 'prof': i = i.convert('RGB').resize((l, h), Image.NEAREST); i.save(b, 'WEBP', lossless=True, quality=70, method=4)
    elif mode == 'masque': i.convert('RGB').resize((l, h), Image.BILINEAR).save(b, 'WEBP', lossless=True, quality=80, method=5)      # qui est devant, où sont les écrans : la moindre bavure se verrait
    else:
        i = i.convert('RGBA' if i.mode in ('RGBA', 'P', 'LA') else 'RGB'); i = i.resize((l, h), Image.LANCZOS) if i.size[0] > l else i; i.save(b, 'WEBP', quality=q, method=5)
    return 1
def son(j):
    a, b, o = j
    if frais(a, b): return 0
    os.makedirs(os.path.dirname(b), exist_ok=True); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a, *o, b + '.tmp.ogg'], check=True); os.replace(b + '.tmp.ogg', b); return 1
def objet(j):
    """un objet 3D dont les images sont ramenées à 512 points ; tout le reste est recopié tel quel"""
    a, b = j
    if frais(a, b): return 0
    os.makedirs(os.path.dirname(b), exist_ok=True); d = open(a, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; g = json.loads(d[20:20 + n]); bin_ = d[28 + n:]; neuf = bytearray(); images = {i['bufferView'] for i in g.get('images', []) if 'bufferView' in i}
    for k, v in enumerate(g.get('bufferViews', [])):
        e = v.get('extensions', {}).get('EXT_meshopt_compression'); c = e if e else v
        if c.get('buffer', 0) != 0: continue
        m = bin_[c.get('byteOffset', 0):c.get('byteOffset', 0) + c['byteLength']]
        if k in images:
            i = Image.open(io.BytesIO(m)); h = max(i.size)
            if h > 512: i = i.convert('RGBA' if i.mode in ('RGBA', 'LA', 'P') else 'RGB').resize([max(4, round(x * 512 / h)) for x in i.size], Image.LANCZOS); s = io.BytesIO(); i.save(s, 'WEBP', quality=80, method=5); m = s.getvalue()
        neuf += b'\0' * (-len(neuf) % 8); c['byteOffset'] = len(neuf); c['byteLength'] = len(m); neuf += m
    g['buffers'][0]['byteLength'] = len(neuf); t = json.dumps(g, ensure_ascii=False, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); neuf += b'\0' * (-len(neuf) % 4)
    open(b, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(neuf)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(neuf), b'BIN\0') + bytes(neuf)); return 1
def blocs(j):
    """une vue du décor : ses trois lumières et la couleur des objets, en blocs ETC2, tête en bas comme les attend la carte graphique"""
    L, b = j
    if all(frais(a, b) for a in L): return 0
    import etcpak
    t = b''
    for a, (l, h) in zip(L, ((1280, 720), (1280, 720), (1280, 720), (640, 360))): t += etcpak.compress_etc2_rgb(Image.open(a).convert('RGB').resize((l, h), Image.LANCZOS).transpose(Image.FLIP_TOP_BOTTOM).convert('RGBA').tobytes(), l, h)
    open(b, 'wb').write(t); return 1
B = [([os.path.join(P, d, f'{v}_{c}.webp') for c in 'abck'], os.path.join(S, 'public', d, v + '.etc')) for d in ('plateau2', 'plateau2/noel') for v in sorted({f[:-7] for f in os.listdir(os.path.join(P, d)) if f.endswith('_k.webp')})]
I, A = [], []
I.append((os.path.join(P, 'plateau2/gens.webp'), os.path.join(S, 'public/plateau2/gens.webp'), 1728, 576, 80, ''))      # les spectateurs : sur la télé, on ne les voit que de loin
O = [(os.path.join(P, 'tresors', f), os.path.join(S, 'public/tresors', f)) for f in sorted(os.listdir(os.path.join(P, 'tresors'))) if f.endswith('.glb')]
for d in ('plateau2', 'plateau2/noel'):
    for f in sorted(os.listdir(os.path.join(P, d))):
        if not f.endswith('.webp') or f[-7:-5][:1] != '_' or f.startswith('sonde'): continue
        nom, c = f[:-5].rsplit('_', 1); t = (1280, 720) if c in 'abcm' else (720, 405) if c == 'd' else (640, 360)
        I.append((os.path.join(P, d, f), os.path.join(S, 'public', d, f), *t, 82 if c == 'a' else 78, {'d': 'prof', 'm': 'masque'}.get(c, '')))
for f in sorted(os.listdir(os.path.join(P, 'visuels/photos'))):
    if f.endswith('.webp'): I.append((os.path.join(P, 'visuels/photos', f), os.path.join(S, 'public/visuels/photos', f), 768, 512, 66, ''))
DUREES = json.load(open(os.path.join(P, 'musique/index.json')))
for f in sorted(os.listdir(os.path.join(P, 'musique'))):
    # une musique longue pèse dix mégas une fois ouverte, le double en stéréo : sur la télé, elle est en mono
    if f.endswith('.ogg'): A.append((os.path.join(P, 'musique', f), os.path.join(S, 'public/musique', f), ['-ac', '1', '-c:a', 'libopus', '-b:a', '60k', '-vbr', 'on'] if DUREES.get(f[:-4], {}).get('duree', 0) > 14 else ['-c:a', 'libopus', '-b:a', '72k', '-vbr', 'on']))
idx = json.load(open(os.path.join(VOIX, 'index.json'))); neuf = {'fichiers': {}}
for k, v in idx['fichiers'].items():
    n = v.rsplit('.', 1)[0] + '.ogg'; neuf['fichiers'][k] = n; A.append((os.path.join(VOIX, v), os.path.join(S, 'public/voix-elevenlabs', n), ['-ac', '1', '-ar', '24000', '-c:a', 'libopus', '-b:a', '24k', '-application', 'voip']))
lib = json.load(open(os.path.join(P, 'voix/index.json')))['fichiers']; reste = {}      # les phrases que seule la voix libre connaît
for k, v in lib.items():
    if k not in idx['fichiers'] and os.path.exists(os.path.join(P, 'voix', v)): n = v.rsplit('.', 1)[0] + '.ogg'; reste[k] = n; A.append((os.path.join(P, 'voix', v), os.path.join(S, 'public/voix', n), ['-ac', '1', '-ar', '24000', '-c:a', 'libopus', '-b:a', '24k', '-application', 'voip']))
os.makedirs(os.path.join(S, 'public/voix'), exist_ok=True); json.dump({'moteur': 'libre', 'fichiers': reste}, open(os.path.join(S, 'public/voix/index.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
A = list({j[1]: j for j in A}.values()); os.makedirs(os.path.join(S, 'public/voix-elevenlabs'), exist_ok=True); json.dump(neuf, open(os.path.join(S, 'public/voix-elevenlabs/index.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
with Pool(2) as p: a = sum(p.imap_unordered(image, I, 8)); b = sum(p.imap_unordered(son, A, 8)); c = sum(p.imap_unordered(objet, O, 4)) + sum(p.imap_unordered(blocs, B, 2))
t = {}
for r, _, L in os.walk(S):
    for f in L: k = os.path.relpath(r, S); t[k] = t.get(k, 0) + os.path.getsize(os.path.join(r, f))
print('refaits :', a, 'images,', b, 'sons,', c, 'objets et vues ;', ', '.join(f'{k} {v / 1e6:.1f} Mo' for k, v in sorted(t.items())))
