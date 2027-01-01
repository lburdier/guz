package fr.guz.tele;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.ActivityManager;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.res.ColorStateList;
import android.content.res.AssetFileDescriptor;
import android.content.res.AssetManager;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.StatFs;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import org.json.JSONObject;

/** GUZ tout entier dans la télé : le petit serveur web, le moteur du jeu et le plateau. Les téléphones se connectent directement à elle, sans PC.
 * L'appli ne pèse que quelques mégas : au premier lancement elle télécharge les données du jeu (voir Paquets), ensuite elle n'a plus besoin d'Internet. */
public class Tele extends Activity implements Serveur.Maison {
    private static final int PORT = 3000, PORT_RECHERCHE = 3999;
    private FrameLayout cadre;
    private WebView vue;
    private TextView mot;
    private volatile Serveur serveur;
    private volatile DatagramSocket oreille;
    private volatile int port;
    private String cle = "";
    private int pannes = 0;
    private final Paquets paquets = new Paquets();
    private volatile File donnees;
    private volatile boolean fini = false;
    private final Object signal = new Object();
    private LinearLayout charge;
    private ProgressBar jauge;
    private TextView titre, detail;
    private boolean attendRetour = false;
    private WifiManager.WifiLock wifi;
    private WifiManager.MulticastLock diffusion;
    private final Handler principal = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        cadre = new FrameLayout(this); cadre.setBackgroundColor(0xFF0D0920);
        mot = new TextView(this); mot.setTextColor(0xFFFFFFFF); mot.setTextSize(22); mot.setGravity(Gravity.CENTER); mot.setPadding(80, 40, 80, 40); mot.setVisibility(View.GONE);
        cadre.addView(mot, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(cadre); pleinEcran();
        byte[] h = new byte[18]; new SecureRandom().nextBytes(h); StringBuilder t = new StringBuilder(); for (byte b : h) t.append(Integer.toHexString((b & 255) | 256).substring(1)); cle = t.toString();
        garderWifi();
        new Thread(new Runnable() { @Override public void run() { demarrer(); } }, "guz-depart").start();
    }

    /** le serveur d'abord, puis la page qui contient le moteur et l'écran */
    private void demarrer() {
        try {
            Serveur s = new Serveur(this, cle, versionAppli()); s.lireManifeste(getAssets().open("manifeste.txt"), paquets);
            if (!paquets.liste.isEmpty()) { donnees = preparerDonnees(); if (donnees == null || fini) return; }
            port = s.ouvrir(PORT); serveur = s;
            new Thread(new Runnable() { @Override public void run() { repondreAuxTelephones(); } }, "guz-recherche").start();
            runOnUiThread(new Runnable() { @Override public void run() { montrer(); } });
        } catch (final Exception e) { dire("Départ impossible : " + e); runOnUiThread(new Runnable() { @Override public void run() { ecrire("GUZ n'a pas réussi à démarrer.\n" + e.getMessage()); } }); }
    }

    // ------------------------------------------------------------------ le premier lancement : les données du jeu arrivent
    /** là où les données peuvent se ranger : dans la télé d'abord, sinon sur une clé USB ou une carte branchée dessus */
    private List<File> endroits() {
        List<File> L = new ArrayList<File>(); L.add(new File(getNoBackupFilesDir(), "jeu")); try { File[] E = getExternalFilesDirs(null); if (E != null) for (File f : E) if (f != null) L.add(new File(f, "jeu")); } catch (RuntimeException e) { dire("Stockage : " + e); } return L;
    }
    private File preparerDonnees() {
        while (!fini) {
            try {
                final File d = paquets.choisir(endroits()); if (paquets.complet(d)) return d;
                annoncer("GUZ installe son plateau", "", (int) (paquets.fait(d) * 1000 / Math.max(1, paquets.total())));
                paquets.charger(d, new Paquets.Suivi() {
                    @Override public void avance(long fait, long total) { annoncer("GUZ installe son plateau", mo(fait) + " sur " + mo(total) + ". C'est seulement la première fois.", (int) (fait * 1000 / Math.max(1, total))); }
                    @Override public void attend(int essai) { annoncer("GUZ installe son plateau", "La connexion a coupé, ça reprend tout seul.", -1); }
                    @Override public boolean arrete() { return fini; }
                });
                if (paquets.complet(d)) { runOnUiThread(new Runnable() { @Override public void run() { if (charge != null) charge.setVisibility(View.GONE); } }); return d; }
            } catch (Paquets.PlusDePlace e) {
                dire("Place : il manque " + e.manque); annoncer("Il manque " + mo(Math.max(1000000L, e.manque)) + " sur la télé", "Dans les paramètres de la télé, désinstalle une appli qui ne sert plus,\nou branche une clé USB à la télé. Ensuite, appuie sur OK.", -2); attendreOk();
            } catch (IOException e) {
                dire("Données : " + e); annoncer("Le téléchargement s'est arrêté", "GUZ a besoin d'Internet pour son premier lancement (" + mo(paquets.total()) + ").\nVérifie la connexion de la télé, puis appuie sur OK : ce qui est déjà là est gardé.", -2); attendreOk();
            }
        }
        return null;
    }
    private void attendreOk() { synchronized (signal) { try { signal.wait(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } } }
    private void reprendre() { synchronized (signal) { signal.notifyAll(); } }
    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    /** part : sur mille ; -1 laisse la jauge où elle est, -2 la cache */
    private void annoncer(final String t, final String s, final int part) {
        runOnUiThread(new Runnable() { @Override public void run() {
            if (charge == null) {
                charge = new LinearLayout(Tele.this); charge.setOrientation(LinearLayout.VERTICAL); charge.setGravity(Gravity.CENTER);
                ImageView i = new ImageView(Tele.this); i.setImageResource(R.drawable.banniere); charge.addView(i, new LinearLayout.LayoutParams(dp(320), dp(180)));
                titre = new TextView(Tele.this); titre.setTextColor(0xFFFFFFFF); titre.setTextSize(28); titre.setGravity(Gravity.CENTER); LinearLayout.LayoutParams a = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); a.topMargin = dp(26); charge.addView(titre, a);
                jauge = new ProgressBar(Tele.this, null, android.R.attr.progressBarStyleHorizontal); jauge.setMax(1000); jauge.setProgressTintList(ColorStateList.valueOf(0xFFFFC52E)); jauge.setProgressBackgroundTintList(ColorStateList.valueOf(0xFF6A5FC0)); LinearLayout.LayoutParams b = new LinearLayout.LayoutParams(dp(460), dp(18)); b.topMargin = dp(18); charge.addView(jauge, b);
                detail = new TextView(Tele.this); detail.setTextColor(0xFFCFC8F5); detail.setTextSize(19); detail.setGravity(Gravity.CENTER); LinearLayout.LayoutParams c = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); c.topMargin = dp(12); charge.addView(detail, c);
                cadre.addView(charge, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            }
            charge.setVisibility(View.VISIBLE); titre.setText(t); detail.setText(s); if (part >= 0) { jauge.setVisibility(View.VISIBLE); jauge.setProgress(part); } else if (part == -2) jauge.setVisibility(View.INVISIBLE);
        } });
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void montrer() {
        if (isFinishing()) return;
        WebView v;
        try { v = new WebView(this); } catch (RuntimeException e) { ecrire("Cette télé n'a pas d'affichage web.\nDans le Play Store, installe « Android System WebView », puis relance GUZ."); return; }
        vue = v; v.setBackgroundColor(0xFF0D0920); v.setOverScrollMode(View.OVER_SCROLL_NEVER); v.setVerticalScrollBarEnabled(false); v.setHorizontalScrollBarEnabled(false); v.setFocusable(true); v.setFocusableInTouchMode(true);
        WebSettings r = v.getSettings(); r.setJavaScriptEnabled(true); r.setDomStorageEnabled(true); r.setMediaPlaybackRequiresUserGesture(false); r.setCacheMode(WebSettings.LOAD_NO_CACHE); r.setAllowFileAccess(false); r.setAllowContentAccess(false); r.setGeolocationEnabled(false); r.setUseWideViewPort(true); r.setTextZoom(100); r.setSupportZoom(false);
        // le dessin du jeu passe avant le reste quand la mémoire manque
        if (Build.VERSION.SDK_INT >= 26) try { WebView.class.getMethod("setRendererPriorityPolicy", int.class, boolean.class).invoke(v, 2, false); } catch (Exception e) { /* cet Android ne sait pas faire */ }
        v.addJavascriptInterface(new Pont(), "GuzTele"); v.setWebChromeClient(new WebChromeClient());
        v.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, String url) { return !url.startsWith("http://localhost:" + port + "/"); }
            @Override public void onReceivedError(WebView w, WebResourceRequest q, WebResourceError e) { if (q.isForMainFrame()) { dire("Page : " + e.getErrorCode()); principal.postDelayed(new Runnable() { @Override public void run() { if (vue != null) vue.loadUrl(adresse()); } }, 1500); } }
            /** la télé a repris la mémoire du jeu : on repart au lieu de tout fermer */
            public boolean onRenderProcessGone(WebView w, RenderProcessGoneDetail d) {
                dire("L'affichage a été arrêté par la télé (" + (d != null && d.didCrash() ? "panne" : "mémoire") + ")."); cadre.removeView(w); try { w.destroy(); } catch (RuntimeException e) { /* déjà parti */ } vue = null;
                if (++pannes > 3) ecrire("La télé manque de mémoire pour GUZ.\nFerme les autres applis (ou éteins et rallume la télé), puis relance GUZ."); else principal.postDelayed(new Runnable() { @Override public void run() { montrer(); } }, 800); return true;
            }
        });
        cadre.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)); mot.setVisibility(View.GONE); v.loadUrl(adresse()); v.requestFocus();
    }
    private String adresse() { return "http://localhost:" + port + "/_moteur/page?cle=" + cle + (pannes > 0 ? "&plus=" + "%26hauteur%3D396" : ""); }
    private void ecrire(String t) { mot.setText(t); mot.setVisibility(View.VISIBLE); mot.bringToFront(); }

    private void pleinEcran() { getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION); }
    @Override public void onWindowFocusChanged(boolean oui) { super.onWindowFocusChanged(oui); if (oui) pleinEcran(); }

    // ------------------------------------------------------------------ la télécommande
    private static String nom(int touche) {
        switch (touche) {
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER: case KeyEvent.KEYCODE_NUMPAD_ENTER: case KeyEvent.KEYCODE_BUTTON_A: return "ok";
            case KeyEvent.KEYCODE_BACK: case KeyEvent.KEYCODE_ESCAPE: case KeyEvent.KEYCODE_BUTTON_B: return "retour";
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: case KeyEvent.KEYCODE_MEDIA_PLAY: case KeyEvent.KEYCODE_MEDIA_PAUSE: case KeyEvent.KEYCODE_BUTTON_START: return "pause";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "gauche"; case KeyEvent.KEYCODE_DPAD_RIGHT: return "droite"; case KeyEvent.KEYCODE_DPAD_UP: return "haut"; case KeyEvent.KEYCODE_DPAD_DOWN: return "bas";
            case KeyEvent.KEYCODE_MENU: case KeyEvent.KEYCODE_BUTTON_SELECT: case KeyEvent.KEYCODE_INFO: return "menu";
            default: return null;
        }
    }
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        final String n = nom(e.getKeyCode()); if (n == null) return super.dispatchKeyEvent(e);
        if (e.getAction() != KeyEvent.ACTION_DOWN || (e.getRepeatCount() > 0 && (n.equals("ok") || n.equals("retour") || n.equals("pause") || n.equals("menu") || e.getRepeatCount() % 3 != 0))) return true;
        if (vue == null) { if (n.equals("retour")) finish(); else if (n.equals("ok")) reprendre(); return true; }
        // Retour : la page ouvre son menu. Si elle ne répond pas (elle charge encore, ou elle est bloquée), la touche quitte l'appli comme d'habitude
        if (n.equals("retour")) { attendRetour = true; principal.postDelayed(new Runnable() { @Override public void run() { if (attendRetour) finish(); } }, 1800); }
        vue.evaluateJavascript("window.touche ? touche('" + n + "') : false", new ValueCallback<String>() { @Override public void onReceiveValue(String r) { if (n.equals("retour")) { attendRetour = false; if (!"true".equals(r)) finish(); } } });
        return true;
    }

    // ------------------------------------------------------------------ ce que la page demande à l'appli
    public final class Pont {
        @JavascriptInterface public void quitter() { runOnUiThread(new Runnable() { @Override public void run() { finish(); } }); }
        @JavascriptInterface public String infos() {
            JSONObject o = new JSONObject();
            try {
                ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo(); ((ActivityManager) getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(m); StatFs s = new StatFs((donnees != null ? donnees : getFilesDir()).getPath());
                o.put("modele", Build.MANUFACTURER + " " + Build.MODEL); o.put("android", Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")"); o.put("appli", versionAppli()); o.put("vue", versionVue());
                o.put("memoire", mo(m.availMem) + " libres sur " + mo(m.totalMem)); o.put("place", mo(s.getAvailableBytes()));
            } catch (Exception e) { dire("Infos : " + e); }
            return o.toString();
        }
    }
    private static String mo(long n) { return n > 1000000000L ? String.format(Locale.FRANCE, "%.1f Go", n / 1e9) : (n / 1000000L) + " Mo"; }
    private String versionAppli() { try { PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0); return p.versionName + "-" + p.versionCode; } catch (Exception e) { return "0"; } }
    private static String versionVue() { if (Build.VERSION.SDK_INT >= 26) try { PackageInfo p = (PackageInfo) WebView.class.getMethod("getCurrentWebViewPackage").invoke(null); if (p != null) return p.versionName; } catch (Exception e) { /* inconnue */ } return ""; }

    // ------------------------------------------------------------------ ce que le serveur demande à l'appli (voir Serveur.Maison)
    @Override public InputStream ouvrir(Serveur.Fiche f, long debut) throws IOException {
        if (f.range.indexOf(':') > 0) return paquets.ouvrir(donnees, f.range, debut);
        AssetFileDescriptor d = getAssets().openFd(f.range); FileInputStream in = d.createInputStream(); long n = 0; while (n < debut) { long k = in.skip(debut - n); if (k <= 0) break; n += k; } return in;
    }
    private File dossier() { File d = new File(getFilesDir(), "donnees"); d.mkdirs(); return d; }
    @Override public Map<String, byte[]> sauvegardes() {
        Map<String, byte[]> m = new TreeMap<String, byte[]>(); File[] L = dossier().listFiles(); if (L == null) return m;
        for (File f : L) if (f.getName().endsWith(".json")) try { m.put(f.getName(), Serveur.toutLire(new FileInputStream(f))); } catch (IOException e) { dire("Sauvegarde illisible : " + f.getName()); } return m;
    }
    @Override public synchronized void sauver(String nom, byte[] c) throws IOException {
        File f = new File(dossier(), nom), t = new File(dossier(), nom + ".tmp"); FileOutputStream o = new FileOutputStream(t); try { o.write(c); o.getFD().sync(); } finally { o.close(); } if (!t.renameTo(f)) throw new IOException("écriture refusée");
    }
    @Override public byte[] dehors(String u) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection(); c.setConnectTimeout(6000); c.setReadTimeout(8000); c.setInstanceFollowRedirects(false); c.setRequestProperty("User-Agent", "GUZ");
        try { if (c.getResponseCode() != 200) throw new IOException("réponse " + c.getResponseCode()); return Serveur.toutLire(c.getInputStream()); } finally { c.disconnect(); }
    }
    @Override public void dire(String t) { Log.i("GUZ", t); }

    /** l'appli du téléphone crie « GUZ? » sur le wifi : la télé lui répond, et personne n'a d'adresse à taper */
    private void repondreAuxTelephones() {
        try {
            DatagramSocket s = new DatagramSocket(null); s.setReuseAddress(true); s.bind(new java.net.InetSocketAddress(PORT_RECHERCHE)); oreille = s; byte[] b = new byte[64];
            while (oreille != null) {
                DatagramPacket p = new DatagramPacket(b, b.length); s.receive(p); if (p.getLength() < 4 || b[0] != 'G' || b[1] != 'U' || b[2] != 'Z' || b[3] != '?') continue;
                byte[] r = ("GUZ!{\"port\":" + port + ",\"nom\":" + JSONObject.quote(Build.MODEL == null ? "La télé" : Build.MODEL) + ",\"version\":" + JSONObject.quote(versionAppli().split("-")[0]) + ",\"tele\":true}").getBytes(Serveur.UTF8); s.send(new DatagramPacket(r, r.length, p.getAddress(), p.getPort()));
            }
        } catch (IOException e) { /* pas de réseau, ou l'appli se ferme */ }
    }
    /** le wifi de la télé reste bien éveillé pendant la partie : un buzzer n'attend pas */
    private void garderWifi() {
        try { WifiManager w = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE); wifi = w.createWifiLock(Build.VERSION.SDK_INT >= 29 ? 4 : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "guz"); wifi.setReferenceCounted(false); wifi.acquire(); diffusion = w.createMulticastLock("guz"); diffusion.setReferenceCounted(false); diffusion.acquire(); } catch (RuntimeException e) { dire("Wifi : " + e); }
    }

    @Override protected void onStop() { super.onStop(); if (vue != null) { vue.evaluateJavascript("window.touche && touche('fond')", null); vue.onPause(); } }
    @Override protected void onStart() { super.onStart(); if (vue != null) { vue.onResume(); vue.evaluateJavascript("window.touche && touche('devant')", null); } }
    @Override
    protected void onDestroy() {
        fini = true; reprendre();
        DatagramSocket o = oreille; oreille = null; if (o != null) o.close(); final Serveur s = serveur; serveur = null; if (vue != null) { cadre.removeView(vue); vue.destroy(); vue = null; }
        if (s != null) new Thread(new Runnable() { @Override public void run() { s.fermer(); } }).start();
        try { if (wifi != null && wifi.isHeld()) wifi.release(); if (diffusion != null && diffusion.isHeld()) diffusion.release(); } catch (RuntimeException e) { /* déjà rendus */ } super.onDestroy();
    }
}
