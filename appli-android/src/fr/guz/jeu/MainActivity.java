package fr.guz.jeu;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.graphics.Bitmap;
import android.graphics.Rect;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Vibrator;
import android.util.Base64;
import android.view.MotionEvent;
import android.view.Surface;
import android.view.View;
import android.view.ViewTreeObserver;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.SocketTimeoutException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** GUZ sur le téléphone : la collection (fichiers de l'appli, sans réseau), la manette (page servie par le PC) et la recherche du PC sur le wifi. */
public class MainActivity extends Activity {
    /** adresse réservée par Google aux fichiers livrés avec une appli : rien ne part sur Internet */
    private static final String HOTE = "appassets.androidplatform.net", ACCUEIL = "https://" + HOTE + "/index.html", VERSION = "2.3";
    private static final int PORT_RECHERCHE = 3999;
    protected WebView vue;
    private SharedPreferences coffre;
    private final Handler principal = new Handler(Looper.getMainLooper());
    private volatile boolean cherche = false, clavierOuvert = false;
    private SensorManager capteurs;
    private volatile String cap = "";
    private boolean regarde = false;

    /** la page ouverte au lancement : la collection sur un téléphone, l'écran d'attente sur une télé */
    protected String accueil() { return ACCUEIL; }
    protected boolean estTele() { return false; }

    /** seules les adresses du réseau de la maison sont ouvertes dans l'appli */
    static boolean adresseLocale(String hote) {
        if (hote == null) return false;
        String[] p = hote.split("\\.");
        if (p.length != 4) return false;
        int[] n = new int[4];
        try { for (int i = 0; i < 4; i++) { n[i] = Integer.parseInt(p[i]); if (n[i] < 0 || n[i] > 255) return false; } } catch (NumberFormatException e) { return false; }
        return n[0] == 10 || (n[0] == 192 && n[1] == 168) || (n[0] == 172 && n[1] >= 16 && n[1] <= 31) || (n[0] == 100 && n[1] >= 64 && n[1] <= 127) || (n[0] == 169 && n[1] == 254);
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        coffre = getSharedPreferences("guz", Context.MODE_PRIVATE);
        vue = new WebView(this);
        vue.setBackgroundColor(0xFF0D0920);
        vue.setOverScrollMode(View.OVER_SCROLL_NEVER);
        vue.setVerticalScrollBarEnabled(false);
        vue.setHorizontalScrollBarEnabled(false);
        vue.setFocusable(true);
        vue.setFocusableInTouchMode(true);
        vue.setHapticFeedbackEnabled(false);
        // un appui long sur un bouton ou une image ne sélectionne rien ; dans un champ, il sert toujours à coller
        vue.setOnLongClickListener(new View.OnLongClickListener() { @Override public boolean onLongClick(View v) { WebView.HitTestResult t = vue.getHitTestResult(); return t == null || t.getType() != WebView.HitTestResult.EDIT_TEXT_TYPE; } });
        // sans la main sur la vue, Android refuse d'ouvrir le clavier : on la reprend dès qu'un doigt se pose
        vue.setOnTouchListener(new View.OnTouchListener() { @Override public boolean onTouch(View v, MotionEvent e) { if (e.getActionMasked() == MotionEvent.ACTION_DOWN && !v.hasFocus()) v.requestFocus(); return false; } });
        vue.addOnLayoutChangeListener(new View.OnLayoutChangeListener() { @Override public void onLayoutChange(View v, int g, int h, int d, int b, int g0, int h0, int d0, int b0) { garderLesBords(d - g, b - h); } });
        WebSettings r = vue.getSettings();
        r.setJavaScriptEnabled(true);
        r.setDomStorageEnabled(true);
        r.setMediaPlaybackRequiresUserGesture(false);
        r.setTextZoom(100);
        r.setSupportZoom(false);
        r.setAllowFileAccess(false);
        r.setAllowContentAccess(false);
        vue.addJavascriptInterface(new Pont(), "GuzAppli");
        vue.setWebChromeClient(new WebChromeClient());
        vue.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                Uri u = Uri.parse(url);
                if ("https".equals(u.getScheme()) && HOTE.equals(u.getHost())) return false;
                if ("http".equals(u.getScheme()) && adresseLocale(u.getHost())) return false;
                if ("http".equals(u.getScheme()) || "https".equals(u.getScheme())) dehors(u);
                return true;
            }
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
                return HOTE.equals(q.getUrl().getHost()) ? fichier(q.getUrl().getPath()) : null;
            }
            @Override
            public void onPageStarted(WebView v, String url, Bitmap icone) {
                // l'écran reste allumé pendant une partie, pas devant la collection
                if (url != null && url.startsWith("http://")) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
            @Override
            public void onReceivedError(WebView v, WebResourceRequest q, WebResourceError e) {
                if (q.isForMainFrame() && !HOTE.equals(q.getUrl().getHost())) v.loadUrl(accueil() + "#injoignable");
            }
        });
        // une nouvelle version de l'appli se télécharge avec le navigateur du téléphone
        vue.setDownloadListener(new DownloadListener() { @Override public void onDownloadStart(String url, String agent, String disposition, String genre, long taille) { dehors(Uri.parse(url)); } });
        setContentView(vue);
        vue.requestFocus();
        final View racine = getWindow().getDecorView();
        racine.getViewTreeObserver().addOnGlobalLayoutListener(new ViewTreeObserver.OnGlobalLayoutListener() { @Override public void onGlobalLayout() {
            Rect r = new Rect(); racine.getWindowVisibleDisplayFrame(r); int h = racine.getRootView().getHeight(); clavierOuvert = h > 0 && h - r.bottom > h * 0.16;
        } });
        if (!suivreLien(getIntent())) vue.loadUrl(accueil());
    }

    /** glisser depuis le bord de l'écran fait tourner le personnage ou défiler les thèmes, au lieu de quitter le jeu ; le geste « retour » reste libre dans le bas de l'écran */
    private void garderLesBords(int l, int h) {
        if (Build.VERSION.SDK_INT < 29 || l <= 0 || h <= 0) return;
        try { View.class.getMethod("setSystemGestureExclusionRects", List.class).invoke(vue, Collections.singletonList(new Rect(0, h / 10, l, h * 7 / 10))); } catch (Exception e) { /* cet Android ne sait pas faire */ }
    }

    /** la page attend qu'on écrive : on insiste un peu, certains téléphones ne sont pas prêts tout de suite */
    private void demanderClavier(final int essai) {
        if (clavierOuvert || essai > 4 || isFinishing()) return;
        if (!vue.hasFocus()) vue.requestFocus();
        InputMethodManager c = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        if (c != null) c.showSoftInput(vue, essai < 2 ? InputMethodManager.SHOW_IMPLICIT : 0);
        if (essai >= 2 && Build.VERSION.SDK_INT >= 30) {
            try { Object o = View.class.getMethod("getWindowInsetsController").invoke(vue); int ime = (Integer) Class.forName("android.view.WindowInsets$Type").getMethod("ime").invoke(null); if (o != null) Class.forName("android.view.WindowInsetsController").getMethod("show", int.class).invoke(o, ime); } catch (Exception e) { /* autre façon de faire sur cet Android */ }
        }
        principal.postDelayed(new Runnable() { @Override public void run() { demanderClavier(essai + 1); } }, 170);
    }

    /** guz://192.168.1.20:3000 : lien « Ouvrir dans l'appli » de la page du jeu */
    private boolean suivreLien(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"guz".equals(u.getScheme()) || !adresseLocale(u.getHost())) return false;
        int port = u.getPort() > 0 ? u.getPort() : 3000;
        String base = "http://" + u.getHost() + ":" + port, suite = "";
        // la collection et la partie commencées dans le navigateur continuent ici
        for (String cle : new String[] {"code", "pid"}) { String v = u.getQueryParameter(cle); if (v != null && v.matches("[A-Za-z0-9-]{1,48}")) suite += "&" + cle + "=" + v; }
        coffre.edit().putString("guz-dernier-pc", base).apply();
        vue.loadUrl(base + "/m?appli=1" + suite);
        return true;
    }

    private void dehors(Uri u) { try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* aucun navigateur */ } }

    /** un fichier livré avec l'appli */
    private WebResourceResponse fichier(String chemin) {
        Map<String, String> entetes = new HashMap<String, String>(); entetes.put("Cache-Control", "no-cache");
        String n = chemin == null || chemin.length() < 2 ? "index.html" : chemin.substring(1);
        try {
            if (n.contains("..")) throw new IOException(n);
            String genre = genre(n); return new WebResourceResponse(genre, genre.startsWith("text/") || genre.endsWith("json") ? "utf-8" : null, 200, "OK", entetes, getAssets().open(n));
        } catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Introuvable", entetes, new ByteArrayInputStream(new byte[0])); }
    }

    static String genre(String n) {
        String f = n.substring(n.lastIndexOf('.') + 1);
        if (f.equals("html") || f.equals("css")) return "text/" + f;
        if (f.equals("js")) return "text/javascript";
        if (f.equals("json") || f.equals("webmanifest")) return "application/json";
        if (f.equals("webp") || f.equals("png")) return "image/" + f;
        if (f.equals("woff2")) return "font/woff2";
        if (f.equals("glb")) return "model/gltf-binary";
        return "application/octet-stream";
    }

    @Override
    protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); suivreLien(i); }

    @Override
    public void onWindowFocusChanged(boolean oui) {
        super.onWindowFocusChanged(oui);
        if (oui && !vue.hasFocus()) vue.requestFocus();
        if (oui) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public void onBackPressed() {
        // la page ferme d'abord ce qui est ouvert ; ensuite la partie rend la main à la collection, et la collection au téléphone
        vue.evaluateJavascript("(window.surRetour && surRetour()) ? 1 : 0", new ValueCallback<String>() { @Override public void onReceiveValue(String fait) {
            if ("1".equals(fait)) return;
            String u = vue.getUrl();
            if (u != null && u.startsWith("http://")) vue.loadUrl(accueil() + "#retour"); else finish();
        } });
    }

    @Override
    protected void onPause() { super.onPause(); if (regarde && capteurs != null) capteurs.unregisterListener(oeil); }

    @Override
    protected void onResume() { super.onResume(); if (regarde) suivreRegard(true); }

    @Override
    protected void onDestroy() { cherche = false; regarde = false; if (capteurs != null) capteurs.unregisterListener(oeil); vue.destroy(); super.onDestroy(); }

    /** la vue dans le plateau : bouger le téléphone fait tourner la tête */
    private final SensorEventListener oeil = new SensorEventListener() {
        private final float[] q = new float[4];
        @Override public void onSensorChanged(SensorEvent e) {
            SensorManager.getQuaternionFromVector(q, e.values);
            int o = getWindowManager().getDefaultDisplay().getRotation();
            cap = q[0] + "," + q[1] + "," + q[2] + "," + q[3] + "," + (o == Surface.ROTATION_90 ? 90 : o == Surface.ROTATION_180 ? 180 : o == Surface.ROTATION_270 ? 270 : 0);
        }
        @Override public void onAccuracyChanged(Sensor s, int precision) { }
    };
    private boolean suivreRegard(boolean oui) {
        if (capteurs == null) capteurs = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (capteurs == null) return false;
        capteurs.unregisterListener(oeil); cap = "";
        if (!oui) return false;
        Sensor s = capteurs.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR); if (s == null) s = capteurs.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        return s != null && capteurs.registerListener(oeil, s, SensorManager.SENSOR_DELAY_GAME);
    }

    /** une vibration dessinée : des durées, et la force de chacune (0 à 255). Faux si ce téléphone ne sait pas doser : la page fait alors autrement. */
    private boolean sentir(String durees, String forces) {
        try {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator() || Build.VERSION.SDK_INT < 26 || !Boolean.TRUE.equals(Vibrator.class.getMethod("hasAmplitudeControl").invoke(v))) return false;
            String[] d = durees.split(","), f = forces.split(","); if (d.length != f.length || d.length > 200) return false;
            long[] temps = new long[d.length]; int[] force = new int[d.length];
            for (int i = 0; i < d.length; i++) { temps[i] = Math.max(1, Math.min(4000, Long.parseLong(d[i].trim()))); force[i] = Math.max(0, Math.min(255, Integer.parseInt(f[i].trim()))); }
            Class<?> c = Class.forName("android.os.VibrationEffect"); Object e = c.getMethod("createWaveform", long[].class, int[].class, int.class).invoke(null, temps, force, -1);
            AudioAttributes jeu = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
            Vibrator.class.getMethod("vibrate", c, AudioAttributes.class).invoke(v, e, jeu); return true;
        } catch (Exception e) { return false; }
    }

    protected void prevenir(final String js) { principal.post(new Runnable() { @Override public void run() { vue.evaluateJavascript(js, null); } }); }

    /** ce que la page peut demander à l'appli */
    private class Pont {
        @JavascriptInterface public String lire(String cle) { return coffre.getString(cle, ""); }
        @JavascriptInterface public void ecrire(String cle, String valeur) {
            if (cle == null || !cle.startsWith("guz-") || (valeur != null && valeur.length() > 900000)) return;
            if (valeur == null || valeur.isEmpty()) coffre.edit().remove(cle).apply(); else coffre.edit().putString(cle, valeur).apply();
        }
        @JavascriptInterface public String version() { return VERSION; }
        @JavascriptInterface public void clavier() { principal.post(new Runnable() { @Override public void run() { demanderClavier(0); } }); }
        @JavascriptInterface public boolean clavierOuvert() { return clavierOuvert; }
        @JavascriptInterface public void rejoindre(final String base) {
            final Uri u = Uri.parse(base);
            if (!"http".equals(u.getScheme()) || !adresseLocale(u.getHost())) { prevenir("window.surErreur && surErreur('adresse')"); return; }
            coffre.edit().putString("guz-dernier-pc", base).apply();
            principal.post(new Runnable() { @Override public void run() { vue.loadUrl(base + "/m?appli=1"); } });
        }
        /** envoie l'image d'un objet gagné vers une autre appli, au choix du joueur */
        @JavascriptInterface public void partager(final String image64, final String texte) {
            if (image64 == null || image64.length() > 9000000) return;
            principal.post(new Runnable() { @Override public void run() {
                try {
                    File d = new File(getCacheDir(), "partage"); d.mkdirs();
                    FileOutputStream f = new FileOutputStream(new File(d, Partage.NOM)); try { f.write(Base64.decode(image64, Base64.DEFAULT)); } finally { f.close(); }
                    Uri u = Uri.parse("content://" + getPackageName() + ".partage/" + System.currentTimeMillis() + "/" + Partage.NOM);
                    Intent i = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, u).putExtra(Intent.EXTRA_TEXT, texte).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    i.setClipData(ClipData.newRawUri("", u)); startActivity(Intent.createChooser(i, "Partager"));
                } catch (Exception e) { prevenir("window.surPartageRate && surPartageRate()"); }
            } });
        }
        /** envoie une invitation par message, au choix du joueur */
        @JavascriptInterface public void envoyer(final String texte) {
            if (texte == null || texte.length() > 2000) return;
            principal.post(new Runnable() { @Override public void run() { try { startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, texte), "Inviter")); } catch (Exception e) { /* aucune appli pour ça */ } } });
        }
        @JavascriptInterface public boolean vibrer(String durees, String forces) { return sentir(durees, forces); }
        /** suit les mouvements du téléphone, pour la vue dans le plateau ; faux s'il n'a pas de quoi */
        @JavascriptInterface public boolean regard(final boolean oui) {
            final SensorManager m = (SensorManager) getSystemService(Context.SENSOR_SERVICE); boolean peut = m != null && (m.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR) != null || m.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR) != null);
            principal.post(new Runnable() { @Override public void run() { regarde = oui; suivreRegard(oui); } }); return oui && peut;
        }
        /** « w,x,y,z,rotation de l'écran » ; vide tant que rien n'est mesuré */
        @JavascriptInterface public String cap() { return cap; }
        /** laisse l'écran se coucher pendant la vue dans le plateau */
        @JavascriptInterface public void pivoter(final boolean oui) { principal.post(new Runnable() { @Override public void run() { if (!estTele()) setRequestedOrientation(oui ? ActivityInfo.SCREEN_ORIENTATION_FULL_USER : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT); } }); }
        @JavascriptInterface public boolean tele() { return MainActivity.this.estTele(); }
        /** sur une télé : reçoit l'image du PC */
        @JavascriptInterface public void regarder(final String base) {
            final Uri u = Uri.parse(base); if (!"http".equals(u.getScheme()) || !adresseLocale(u.getHost())) { prevenir("window.surErreur && surErreur('adresse')"); return; }
            coffre.edit().putString("guz-dernier-pc", base).apply();
            principal.post(new Runnable() { @Override public void run() { vue.loadUrl(base + "/tele?appli=1"); } });
        }
        @JavascriptInterface public void accueil() { principal.post(new Runnable() { @Override public void run() { vue.loadUrl(MainActivity.this.accueil()); } }); }
        @JavascriptInterface public void chercher() { if (!cherche) { cherche = true; new Thread(new Recherche()).start(); } }
    }

    /** crie « GUZ? » sur le wifi ; chaque PC qui a le jeu ouvert répond son adresse */
    private class Recherche implements Runnable {
        @Override public void run() {
            JSONArray trouves = new JSONArray();
            List<String> vus = new ArrayList<String>();
            DatagramSocket s = null;
            try {
                s = new DatagramSocket(); s.setBroadcast(true); s.setSoTimeout(350);
                byte[] cri = "GUZ?".getBytes("US-ASCII");
                long fin = System.currentTimeMillis() + 4000, prochain = 0;
                while (cherche && System.currentTimeMillis() < fin) {
                    if (System.currentTimeMillis() >= prochain) {
                        prochain = System.currentTimeMillis() + 900;
                        for (InetAddress a : diffusions()) { try { s.send(new DatagramPacket(cri, cri.length, a, PORT_RECHERCHE)); } catch (Exception e) { /* ce réseau refuse */ } }
                    }
                    try {
                        DatagramPacket p = new DatagramPacket(new byte[512], 512); s.receive(p);
                        String t = new String(p.getData(), 0, p.getLength(), "UTF-8");
                        if (!t.startsWith("GUZ!")) continue;
                        JSONObject o = new JSONObject(t.substring(4));
                        String hote = p.getAddress().getHostAddress(), base = "http://" + hote + ":" + o.optInt("port", 3000);
                        if (!adresseLocale(hote) || vus.contains(base)) continue;
                        vus.add(base);
                        trouves.put(new JSONObject().put("url", base).put("nom", o.optString("nom", "PC")).put("version", o.optString("version", "")).put("tele", o.optBoolean("tele")));
                        prevenir("window.surTrouve && surTrouve(" + trouves.toString() + ")");
                        fin = Math.min(fin, System.currentTimeMillis() + 1200);
                    } catch (SocketTimeoutException e) { /* on réessaie */ }
                }
            } catch (Exception e) { /* pas de wifi */ } finally { if (s != null) s.close(); cherche = false; }
            prevenir("window.surFin && surFin(" + trouves.length() + ")");
        }
        private List<InetAddress> diffusions() throws Exception {
            List<InetAddress> l = new ArrayList<InetAddress>();
            for (NetworkInterface i : Collections.list(NetworkInterface.getNetworkInterfaces())) { if (!i.isUp() || i.isLoopback()) continue; for (InterfaceAddress a : i.getInterfaceAddresses()) if (a.getBroadcast() != null) l.add(a.getBroadcast()); }
            l.add(InetAddress.getByName("255.255.255.255"));
            return l;
        }
    }
}
