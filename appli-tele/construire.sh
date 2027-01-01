#!/bin/sh
# fabrique GUZ-TV.apk (quelques mégas) et sortie/paquets (les données que l'appli télécharge au premier lancement) : le jeu entier sur une Android TV (outils du dépôt Ubuntu : aapt, dalvik-exchange, zipalign, apksigner ; et node, python3, ffmpeg)
#   sh construire.sh [dossier du jeu] [dossier des voix]
set -e; cd "$(dirname "$0")"; J=/usr/lib/android-sdk/platforms/android-23/android.jar; unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
JEU=../guz; A=../appli; [ -d ../public/tresors ] && { JEU=..; A=../appli-android; }; JEU=${1:-$JEU}; VOIX=${2:-$JEU/public/voix-elevenlabs}; CLE=${CLE:-$A}      # la clé de signature est celle de l'appli du téléphone
[ -f "$CLE/guz.keystore" ] || { head -c 18 /dev/urandom | base64 | tr -d '/+=' > "$CLE/signature.txt"; keytool -genkeypair -keystore "$CLE/guz.keystore" -storepass "$(cat "$CLE/signature.txt")" -keypass "$(cat "$CLE/signature.txt")" -alias guz -keyalg RSA -keysize 2048 -validity 12000 -dname "CN=GUZ" -storetype PKCS12 2>/dev/null; }
[ -d node_modules/esbuild ] || npm install --no-audit --no-fund
[ -d persos-t ] || node persos-tele.mjs "$JEU/public/persos" persos-t      # une vingtaine de minutes, la première fois
python3 -c 'import etcpak, PIL' 2>/dev/null || pip install --break-system-packages etcpak pillow
python3 alleger.py "$JEU" "$VOIX" leger; node assembler.js "$JEU" sortie
V=$(node -p "require('$(cd "$JEU" && pwd)/package.json').version"); N=$(node -p "'$V'.split('.').reduce((a, x) => a * 100 + Number(x), 0)")      # 3.1.0 -> 30100 : chaque version remplace la précédente
rm -rf gen obj-appli obj-bouchons; mkdir -p gen obj-appli obj-bouchons; rm -f brut.apk aligne.apk classes.dex
# -0 "" : rien n'est compressé dans l'appli, pour pouvoir lire chaque fichier directement, et sauter au milieu d'un son
aapt package -f -m -J gen -M AndroidManifest.xml -S res -A sortie/appli -I $J -0 "" --version-name "$V" --version-code "$N" -F brut.apk
javac -nowarn -source 8 -target 8 -encoding UTF-8 -bootclasspath $J -d obj-bouchons $(find bouchons -name '*.java') 2>&1 | grep -v "^warning\|^Note\|warnings$" || true
javac -nowarn -source 8 -target 8 -encoding UTF-8 -bootclasspath $J -cp obj-bouchons -d obj-appli $(find gen src -name '*.java') 2>&1 | grep -v "^warning\|^Note\|warnings$" || true
dalvik-exchange --dex --min-sdk-version=21 --output=classes.dex obj-appli; aapt add brut.apk classes.dex >/dev/null; zipalign -f 4 brut.apk aligne.apk
apksigner sign --ks "$CLE/guz.keystore" --ks-pass "file:$CLE/signature.txt" --min-sdk-version 21 --out GUZ-TV.apk aligne.apk; rm -f brut.apk aligne.apk GUZ-TV.apk.idsig
apksigner verify --verbose --min-sdk-version 21 GUZ-TV.apk 2>/dev/null | head -5
# contrôle : tout ce que la liste annonce est bien dans l'appli, entier et non compressé
python3 - <<'P'
import zipfile
z = zipfile.ZipFile('GUZ-TV.apk'); D = {i.filename: i for i in z.infolist()}; n = 0
import glob, hashlib
P = {}
for l in z.read('assets/manifeste.txt').decode().splitlines():
    if l.startswith('#'):
        c = l.split('\t')
        if c[0] == '#paquet': f = open(f'sortie/paquets/{c[1]}-{c[3][:12]}.pack', 'rb').read(); assert len(f) == int(c[2]) and hashlib.sha256(f).hexdigest() == c[3], l; P[c[1]] = len(f)
        continue
    r, t, _, c = l.split('\t'); n += 1
    if ':' in r: p, o = r.split(':'); assert int(o) + int(t) <= P[p], l; continue
    i = D.get('assets/' + r); assert i and i.file_size == int(t) and i.compress_type == 0, l
print(n, 'adresses ;', len(D), 'fichiers dans l\'appli ;', len(P), 'paquets,', round(sum(P.values()) / 1e6, 1), 'Mo à télécharger')
P
cp GUZ-TV.apk "$JEU/public/appli/GUZ-TV.apk"; ls -la GUZ-TV.apk sortie/paquets
echo "Les paquets vont dans la branche tele-contenu du dépôt, sans effacer ceux des versions précédentes."
