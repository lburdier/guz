#!/bin/sh
# fabrique GUZ.apk (outils Android du dépôt Ubuntu : aapt, dalvik-exchange, zipalign, apksigner) et le pose dans le jeu
set -e; cd "$(dirname "$0")"; J=/usr/lib/android-sdk/platforms/android-23/android.jar; unset JAVA_TOOL_OPTIONS
JEU=../guz; [ -d ../public/tresors ] && JEU=..
mkdir -p assets gen obj; find assets gen obj -type f -delete; node assembler.js assets "$JEU"; find assets -name sw.js -delete; find assets -name '*.webmanifest' -delete
rm -f brut.apk aligne.apk GUZ.apk classes.dex; aapt package -f -m -J gen -M AndroidManifest.xml -S res -A assets -I $J -F brut.apk
javac -nowarn -source 8 -target 8 -encoding UTF-8 -bootclasspath $J -d obj $(find gen src -name '*.java') 2>&1 | grep -v "^warning\|^Note\|warnings$" || true
dalvik-exchange --dex --min-sdk-version=21 --output=classes.dex obj; aapt add brut.apk classes.dex >/dev/null; zipalign -f 4 brut.apk aligne.apk
[ -f guz.keystore ] || { head -c 18 /dev/urandom | base64 | tr -d '/+=' > signature.txt; keytool -genkeypair -keystore guz.keystore -storepass "$(cat signature.txt)" -keypass "$(cat signature.txt)" -alias guz -keyalg RSA -keysize 2048 -validity 12000 -dname "CN=GUZ" -storetype PKCS12 2>/dev/null; }
apksigner sign --ks guz.keystore --ks-pass file:signature.txt --min-sdk-version 21 --out GUZ.apk aligne.apk; rm -f brut.apk aligne.apk GUZ.apk.idsig
apksigner verify --verbose --min-sdk-version 21 GUZ.apk | head -5; cp GUZ.apk "$JEU/public/appli/GUZ.apk"; ls -la GUZ.apk
