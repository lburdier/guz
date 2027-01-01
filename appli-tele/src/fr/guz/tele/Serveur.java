package fr.guz.tele;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.Charset;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Le petit serveur web de la télé. Il donne les fichiers du jeu à l'écran et aux téléphones, et fait passer tout le reste
 * (« je buzze », « où en est la partie ? ») au moteur du jeu : le même programme que sur le PC, qui tourne dans la page de l'appli.
 * Rien d'Android ici : le même fichier s'essaie sur un ordinateur (voir essai/Essai.java).
 */
public final class Serveur {
    static final Charset UTF8 = Charset.forName("UTF-8"), LATIN = Charset.forName("ISO-8859-1");

    /** un fichier livré avec l'appli : son nom de rangement, son poids, et s'il est déjà compressé */
    public static final class Fiche {
        public final String range; public final long taille; public final boolean serre;
        public Fiche(String range, long taille, boolean serre) { this.range = range; this.taille = taille; this.serre = serre; }
    }
    /** ce que l'appli (ou l'essai sur ordinateur) fournit au serveur */
    public interface Maison {
        /** ouvre un fichier livré avec l'appli, à partir de cet octet */
        InputStream ouvrir(Fiche f, long debut) throws IOException;
        /** les sauvegardes : profils, parties, questions déjà vues */
        Map<String, byte[]> sauvegardes();
        void sauver(String nom, byte[] contenu) throws IOException;
        /** va chercher une page sur Internet ; seulement chez Deezer (voir permis()) */
        byte[] dehors(String adresse) throws IOException;
        void dire(String texte);
    }

    private final Maison maison;
    private final Map<String, Fiche> fiches = new HashMap<String, Fiche>(9000);
    private final String cle, version;
    private final ExecutorService fils;
    private final ConcurrentHashMap<Integer, Echange> echanges = new ConcurrentHashMap<Integer, Echange>();
    private final AtomicInteger numeros = new AtomicInteger(1);
    private volatile ServerSocket porte;
    private volatile Moteur moteur;
    private volatile int port;
    private volatile String adresses = "";

    /** @param cle un mot de passe tiré au hasard à chaque lancement : seule la page de l'appli peut se faire passer pour le moteur */
    public Serveur(Maison maison, String cle, String version) {
        this.maison = maison; this.cle = cle; this.version = version;
        final AtomicInteger n = new AtomicInteger();
        fils = Executors.newCachedThreadPool(new ThreadFactory() { @Override public Thread newThread(Runnable r) { Thread t = new Thread(null, r, "guz-" + n.incrementAndGet(), 256 * 1024); t.setDaemon(true); return t; } });
    }

    /** la liste des fichiers : une ligne par fichier, « rangement TAB poids TAB z ou - TAB chemin ». Les lignes en « # » parlent des paquets à télécharger */
    public void lireManifeste(InputStream flux, Paquets paquets) throws IOException {
        String t = new String(toutLire(flux), UTF8); int i = 0;
        while (i < t.length()) {
            int f = t.indexOf('\n', i); if (f < 0) f = t.length(); if (t.charAt(i) == '#') { paquets.lireLigne(t.substring(i, f)); i = f + 1; continue; }
            int a = t.indexOf('\t', i), b = t.indexOf('\t', a + 1), c = t.indexOf('\t', b + 1);
            if (a > 0 && c > 0 && c < f) fiches.put(t.substring(c + 1, f), new Fiche(t.substring(i, a), Long.parseLong(t.substring(a + 1, b)), t.charAt(b + 1) == 'z'));
            i = f + 1;
        }
    }

    public int ouvrir(int voulu) throws IOException {
        IOException raison = null;
        for (int p = voulu; p < voulu + 20; p++) {
            try { ServerSocket s = new ServerSocket(); s.setReuseAddress(true); s.bind(new InetSocketAddress(p), 64); porte = s; port = p; break; } catch (IOException e) { raison = e; }
        }
        if (porte == null) throw raison;
        adresses = lireAdresses();
        fils.execute(new Runnable() { @Override public void run() { accueillir(); } });
        fils.execute(new Runnable() { @Override public void run() { surveillerReseau(); } });
        return port;
    }
    public int port() { return port; }
    public boolean relie() { return moteur != null; }
    public void fermer() {
        ServerSocket s = porte; porte = null; try { if (s != null) s.close(); } catch (IOException e) { /* déjà fermée */ }
        Moteur m = moteur; if (m != null) m.fermer(); fils.shutdownNow();
    }

    private void accueillir() {
        while (porte != null) {
            final Socket s;
            try { s = porte.accept(); } catch (IOException e) { if (porte == null) return; dormir(100); continue; }
            try { fils.execute(new Runnable() { @Override public void run() { servir(s); } }); } catch (RuntimeException e) { clore(s); }
        }
    }

    // ------------------------------------------------------------------ une liaison avec un téléphone ou avec l'écran
    private static final class Requete {
        String methode, url, chemin, question = ""; final List<String[]> tetes = new ArrayList<String[]>(); byte[] corps = new byte[0]; boolean garder = true;
        String tete(String nom) { for (String[] t : tetes) if (t[0].equals(nom)) return t[1]; return null; }
    }

    private void servir(Socket s) {
        try {
            s.setTcpNoDelay(true); s.setSoTimeout(75000);
            InputStream in = new BufferedInputStream(s.getInputStream(), 8192); OutputStream out = new BufferedOutputStream(s.getOutputStream(), 32768);
            while (porte != null) {
                Requete r = lire(in); if (r == null) break;
                boolean encore = repondre(r, s, in, out); out.flush();
                if (!encore || !r.garder) break;
            }
        } catch (IOException e) { /* l'appareil est parti */ } catch (RuntimeException e) { maison.dire("Serveur : " + e); } finally { clore(s); }
    }

    private Requete lire(InputStream in) throws IOException {
        String l = ligne(in); if (l == null) return null; if (l.isEmpty()) { l = ligne(in); if (l == null) return null; }
        int a = l.indexOf(' '), b = l.lastIndexOf(' '); if (a < 1 || b <= a) return null;
        Requete r = new Requete(); r.methode = l.substring(0, a); r.url = l.substring(a + 1, b); r.garder = !l.endsWith("1.0"); int poids = 0, n = 0;
        while ((l = ligne(in)) != null && !l.isEmpty()) {
            int d = l.indexOf(':'); if (d < 1 || ++n > 80) continue;
            String nom = l.substring(0, d).trim().toLowerCase(java.util.Locale.ROOT), val = l.substring(d + 1).trim(); r.tetes.add(new String[] {nom, val});
            if (nom.equals("content-length")) { try { poids = Integer.parseInt(val); } catch (NumberFormatException e) { return null; } }
            else if (nom.equals("connection") && val.toLowerCase(java.util.Locale.ROOT).contains("close")) r.garder = false;
        }
        if (l == null || poids < 0 || poids > 90000000) return null;
        int q = r.url.indexOf('?'); String c = q < 0 ? r.url : r.url.substring(0, q); if (q >= 0) r.question = r.url.substring(q + 1);
        try { r.chemin = URLDecoder.decode(c.replace("+", "%2B"), "UTF-8"); } catch (IllegalArgumentException e) { r.chemin = "/?"; }
        if (poids > 0) { r.corps = new byte[poids]; remplir(in, r.corps, poids); }
        return r;
    }

    private boolean repondre(Requete r, Socket s, InputStream in, OutputStream out) throws IOException {
        boolean ici = s.getInetAddress().isLoopbackAddress();
        if (r.chemin.startsWith("/_moteur")) { if (!ici || !cle.equals(parametre(r.question, "cle"))) { texte(out, 403, "Réservé à l'appli."); return false; } return coulisses(r, s, in, out); }
        if (r.chemin.equals("/apk") || r.chemin.equals("/appli/GUZ.apk")) { entete(out, 302, "Location: https://github.com/lburdier/guz/releases/latest/download/GUZ.apk\r\nContent-Length: 0\r\n"); return true; }
        boolean lire = r.methode.equals("GET") || r.methode.equals("HEAD");
        if (lire) {
            String c = r.chemin;
            if (c.equals("/")) c = "/tv/index.html"; else if (c.equals("/m") || c.equals("/m/")) c = "/m/index.html"; else if (c.equals("/appli") || c.equals("/appli/")) c = "/appli/index.html"; else if (c.equals("/favicon.ico")) { entete(out, 204, ""); return true; }
            Fiche f = c.startsWith("/theme-image/") ? fiches.get("themes/" + c.substring(13)) : fiches.get("public" + c);
            if (f != null && !c.contains("..")) { donner(r, f, c, out); return true; }
        }
        Moteur m = moteur;
        if (m == null) { entete(out, 503, "Retry-After: 2\r\nContent-Length: 0\r\n"); return true; }
        return demanderAuMoteur(m, r, s, in, out);
    }

    // ------------------------------------------------------------------ les fichiers
    private void donner(Requete r, Fiche f, String chemin, OutputStream out) throws IOException {
        String genre = genre(chemin), marque = "W/\"" + version + "-" + Long.toString(f.taille, 36) + "\""; boolean tete = r.methode.equals("HEAD"), son = genre.startsWith("audio/");
        String cache = "Cache-Control: " + (chemin.startsWith("/vendor/") || chemin.startsWith("/fonts/") ? "public, max-age=86400" : "no-cache") + "\r\n";
        String plage = r.tete("range");
        if (!son && plage == null && marque.equals(r.tete("if-none-match"))) { entete(out, 304, "ETag: " + marque + "\r\n" + cache); return; }
        long debut = 0, fin = f.taille - 1; int code = 200; String plus = "";
        if (plage != null && plage.startsWith("bytes=") && !f.serre) {
            int t = plage.indexOf('-', 6); String a = t < 0 ? "" : plage.substring(6, t).trim(), b = t < 0 ? "" : plage.substring(t + 1).trim();
            try {
                if (!a.isEmpty()) { debut = Long.parseLong(a); if (!b.isEmpty()) fin = Math.min(fin, Long.parseLong(b)); } else if (!b.isEmpty()) debut = Math.max(0, f.taille - Long.parseLong(b));
                if (debut > fin) { entete(out, 416, "Content-Range: bytes */" + f.taille + "\r\nContent-Length: 0\r\n"); return; }
                code = 206; plus = "Content-Range: bytes " + debut + "-" + fin + "/" + f.taille + "\r\n";
            } catch (NumberFormatException e) { debut = 0; fin = f.taille - 1; code = 200; }
        }
        entete(out, code, "Content-Type: " + genre + "\r\nContent-Length: " + (fin - debut + 1) + "\r\n" + plus + (f.serre ? "Content-Encoding: gzip\r\nVary: Accept-Encoding\r\n" : "Accept-Ranges: bytes\r\n") + (son ? "" : "ETag: " + marque + "\r\n") + cache);
        if (tete) return;
        InputStream in = maison.ouvrir(f, debut);
        try { byte[] b = new byte[32768]; long reste = fin - debut + 1; while (reste > 0) { int n = in.read(b, 0, (int) Math.min(b.length, reste)); if (n < 0) throw new EOFException(chemin); out.write(b, 0, n); reste -= n; } } finally { in.close(); }
    }

    static String genre(String n) {
        String f = n.substring(n.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT);
        if (f.equals("html")) return "text/html; charset=utf-8"; if (f.equals("js")) return "text/javascript; charset=utf-8"; if (f.equals("css")) return "text/css; charset=utf-8"; if (f.equals("json")) return "application/json; charset=utf-8";
        if (f.equals("webp")) return "image/webp"; if (f.equals("png")) return "image/png"; if (f.equals("jpg") || f.equals("jpeg")) return "image/jpeg"; if (f.equals("svg")) return "image/svg+xml"; if (f.equals("ico")) return "image/x-icon";
        if (f.equals("mp3")) return "audio/mpeg"; if (f.equals("ogg") || f.equals("opus") || f.equals("oga")) return "audio/ogg"; if (f.equals("m4a")) return "audio/mp4"; if (f.equals("wav")) return "audio/wav";
        if (f.equals("glb")) return "model/gltf-binary"; if (f.equals("woff2")) return "font/woff2"; if (f.equals("webmanifest")) return "application/manifest+json; charset=utf-8"; if (f.equals("txt")) return "text/plain; charset=utf-8";
        return "application/octet-stream";
    }

    // ------------------------------------------------------------------ ce qui passe par le moteur
    private static final byte[] FIN = new byte[0];
    /** une demande en cours : le moteur y dépose sa réponse, morceau par morceau, et le fil de l'appareil l'écrit */
    private static final class Echange {
        final BlockingQueue<byte[]> file = new LinkedBlockingQueue<byte[]>(); final AtomicInteger enAttente = new AtomicInteger(); volatile String tete; volatile boolean coupe;
        void poser(byte[] b) { enAttente.addAndGet(b.length); file.add(b); }
    }

    private boolean demanderAuMoteur(final Moteur m, Requete r, final Socket s, final InputStream in, OutputStream out) throws IOException {
        final int id = numeros.incrementAndGet(); final Echange e = new Echange(); echanges.put(id, e);
        boolean flux = r.chemin.equals("/flux") || r.chemin.equals("/flux-image");
        try {
            StringBuilder t = new StringBuilder(); t.append(r.methode).append('\n').append(r.url).append('\n').append(s.getInetAddress().getHostAddress()).append('\n');
            for (String[] x : r.tetes) if (!x[0].equals("cookie")) t.append(x[0]).append(": ").append(x[1]).append('\n');
            byte[] h = t.toString().getBytes(UTF8), b = new byte[9 + h.length + r.corps.length]; b[0] = 1; entier(b, 1, id); entier(b, 5, h.length); System.arraycopy(h, 0, b, 9, h.length); System.arraycopy(r.corps, 0, b, 9 + h.length, r.corps.length);
            m.envoyer(b);
            if (flux) {                                  // une liaison qui reste ouverte : un second fil guette son départ
                s.setSoTimeout(0);
                fils.execute(new Runnable() { @Override public void run() { try { while (in.read() >= 0) { /* rien à lire, il écoute */ } } catch (IOException x) { /* coupée */ } e.coupe = true; e.file.add(FIN); } });
            }
            byte[] d = e.file.poll(flux ? 30 : 60, TimeUnit.SECONDS);
            if (d == null) { texte(out, 504, "Le moteur ne répond pas."); return false; }
            if (e.coupe) return false;
            String tete = e.tete; if (tete == null) { texte(out, 502, "Le moteur s'est arrêté."); return false; }
            int l = tete.indexOf('\n'); int code = Integer.parseInt(tete.substring(0, l)); boolean mesuree = tete.toLowerCase(java.util.Locale.ROOT).contains("\ncontent-length:"), vide = code == 204 || code == 304 || r.methode.equals("HEAD"); StringBuilder h2 = new StringBuilder();
            for (String x : tete.substring(l + 1).split("\n")) if (!x.isEmpty() && !x.toLowerCase(java.util.Locale.ROOT).startsWith("connection:")) h2.append(x.replace("\r", "")).append("\r\n");
            boolean morceaux = !mesuree && !vide; if (morceaux) h2.append("Transfer-Encoding: chunked\r\n");
            entete(out, code, h2.toString());
            while (true) {
                if (d == FIN) break;
                if (d.length > 0 && !vide) { e.enAttente.addAndGet(-d.length); if (morceaux) { out.write(Integer.toHexString(d.length).getBytes(LATIN)); out.write('\r'); out.write('\n'); out.write(d); out.write('\r'); out.write('\n'); } else out.write(d); }
                d = e.file.poll(); if (d == null) { out.flush(); d = e.file.take(); }
                if (e.coupe || e.enAttente.get() > 6000000) return false;             // parti, ou si loin derrière qu'il vaut mieux qu'il se rebranche
            }
            if (morceaux) out.write("0\r\n\r\n".getBytes(LATIN));
            return !flux;
        } catch (InterruptedException x) { return false; } finally { echanges.remove(id); byte[] b = new byte[5]; b[0] = 2; entier(b, 1, id); try { m.envoyer(b); } catch (IOException x) { /* moteur parti */ } }
    }

    /** ce que le moteur répond : 1 = l'en-tête, 2 = un morceau, 3 = la fin, 4 = tout d'un coup, 5 = une sauvegarde, 6 = un mot pour le journal */
    private void duMoteur(byte[] b, int n) {
        if (n < 1) return; int genre = b[0];
        if (genre == 5) { int l = lireEntier(b, 1); String nom = new String(b, 5, l, UTF8); byte[] c = new byte[n - 5 - l]; System.arraycopy(b, 5 + l, c, 0, c.length); if (nom.matches("[a-z0-9-]{1,40}\\.json")) try { maison.sauver(nom, c); } catch (IOException e) { maison.dire("Sauvegarde impossible : " + e.getMessage()); } return; }
        if (genre == 6) { maison.dire(new String(b, 1, n - 1, UTF8)); return; }
        if (n < 5) return; Echange e = echanges.get(lireEntier(b, 1)); if (e == null) return;
        if (genre == 1) { e.tete = new String(b, 5, n - 5, UTF8); e.poser(new byte[0]); }
        else if (genre == 2) { byte[] c = new byte[n - 5]; System.arraycopy(b, 5, c, 0, c.length); if (c.length > 0) e.poser(c); }
        else if (genre == 3) { if (n > 5) { byte[] c = new byte[n - 5]; System.arraycopy(b, 5, c, 0, c.length); e.poser(c); } e.file.add(FIN); }
        else if (genre == 4) { int l = lireEntier(b, 5); e.tete = new String(b, 9, l, UTF8); byte[] c = new byte[n - 9 - l]; System.arraycopy(b, 9 + l, c, 0, c.length); e.poser(c); e.file.add(FIN); }
    }

    // ------------------------------------------------------------------ réservé à la page de l'appli
    private boolean coulisses(Requete r, Socket s, InputStream in, OutputStream out) throws IOException {
        String c = r.chemin.substring(8);
        if (c.equals("/lien")) { liaison(r, s, in, out); return false; }
        if (c.equals("/page")) { donner(r, besoin("moteur/page.html"), "/page.html", out); return true; }
        if (c.equals("/moteur.js")) { donner(r, besoin("moteur/moteur.js"), "/moteur.js", out); return true; }
        if (c.equals("/textes")) { donner(r, besoin("moteur/textes.json"), "/textes.json", out); return true; }
        if (c.equals("/donnees")) {                       // les sauvegardes : « nom TAB poids » puis les contenus à la suite
            ByteArrayOutputStream t = new ByteArrayOutputStream(), d = new ByteArrayOutputStream();
            for (Map.Entry<String, byte[]> e : maison.sauvegardes().entrySet()) { t.write((e.getKey() + "\t" + e.getValue().length + "\n").getBytes(UTF8)); d.write(e.getValue()); }
            t.write('\n'); d.writeTo(t); corps(out, 200, "application/octet-stream", t.toByteArray()); return true;
        }
        if (c.equals("/fichier")) { Fiche f = fiches.get(parametre(r.question, "nom")); if (f == null) { texte(out, 404, "Introuvable"); return true; } donner(r, f, "/x.bin", out); return true; }
        if (c.equals("/dehors")) { String u = parametre(r.question, "u"); if (!permis(u)) { texte(out, 403, "Adresse refusée"); return true; } try { corps(out, 200, "application/octet-stream", maison.dehors(u)); } catch (IOException e) { texte(out, 502, String.valueOf(e.getMessage())); } return true; }
        texte(out, 404, "Introuvable"); return true;
    }
    private Fiche besoin(String nom) throws IOException { Fiche f = fiches.get(nom); if (f == null) throw new IOException(nom + " manque"); return f; }
    /** le jeu ne va chercher dehors que des extraits de trente secondes chez Deezer */
    static boolean permis(String u) {
        if (u == null || !u.startsWith("https://")) return false; int f = u.indexOf('/', 8); String h = f < 0 ? u.substring(8) : u.substring(8, f);
        return h.matches("[a-z0-9.-]+") && (h.equals("api.deezer.com") || h.endsWith(".deezer.com") || h.endsWith(".dzcdn.net"));
    }

    // ------------------------------------------------------------------ la liaison avec le moteur : une « WebSocket » toute simple
    private void liaison(Requete r, Socket s, InputStream in, OutputStream out) throws IOException {
        String k = r.tete("sec-websocket-key"); if (k == null) { texte(out, 400, "Liaison attendue"); return; }
        byte[] h; try { h = MessageDigest.getInstance("SHA-1").digest((k + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(LATIN)); } catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
        out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + base64(h) + "\r\n\r\n").getBytes(LATIN)); out.flush(); s.setSoTimeout(0);
        Moteur m = new Moteur(s, in, out), avant = moteur; if (avant != null) avant.fermer(); moteur = m; m.envoyer(motAdresses());
        try { m.ecouter(); } finally {
            if (moteur == m) moteur = null; m.fermer(); maison.dire("Le moteur s'est débranché.");
            for (Echange e : echanges.values()) e.file.add(FIN);
        }
    }
    private final class Moteur {
        private final Socket s; private final InputStream in; private final OutputStream out;
        Moteur(Socket s, InputStream in, OutputStream out) { this.s = s; this.in = in; this.out = out; }
        void fermer() { clore(s); }
        synchronized void trame(int genre, byte[] b, int n) throws IOException {
            out.write(0x80 | genre);
            if (n < 126) out.write(n); else if (n < 65536) { out.write(126); out.write(n >> 8); out.write(n); } else { out.write(127); for (int i = 7; i >= 0; i--) out.write(i > 3 ? 0 : n >> (8 * i)); }
            out.write(b, 0, n); out.flush();
        }
        void envoyer(byte[] b) throws IOException { trame(2, b, b.length); }
        void ecouter() throws IOException {
            byte[] m = new byte[4], gros = new byte[65536]; int plein = 0, sorte = 0;
            while (true) {
                int a = in.read(), b = in.read(); if (a < 0 || b < 0) return; int genre = a & 15; long l = b & 127;
                if (l == 126) l = ((long) octet(in) << 8) | octet(in); else if (l == 127) { l = 0; for (int i = 0; i < 8; i++) l = (l << 8) | octet(in); }
                if (l < 0 || l > 64000000) throw new IOException("trame trop grosse"); boolean masque = (b & 128) != 0; if (masque) remplir(in, m, 4);
                if (genre >= 8) { byte[] p = new byte[(int) l]; remplir(in, p, p.length); if (masque) for (int i = 0; i < p.length; i++) p[i] ^= m[i & 3]; if (genre == 8) return; if (genre == 9) trame(10, p, p.length); continue; }
                if (genre != 0) { plein = 0; sorte = genre; }
                int n = (int) l; if (plein + n > gros.length) { byte[] g = new byte[Math.max(gros.length * 2, plein + n)]; System.arraycopy(gros, 0, g, 0, plein); gros = g; }
                int o = plein, reste = n; while (reste > 0) { int k = in.read(gros, o, reste); if (k < 0) throw new EOFException(); o += k; reste -= k; }
                if (masque) for (int i = 0; i < n; i++) gros[plein + i] ^= m[i & 3];
                plein += n; if ((a & 128) != 0) { if (sorte == 2) duMoteur(gros, plein); plein = 0; if (gros.length > 2000000) gros = new byte[65536]; }
            }
        }
    }

    // ------------------------------------------------------------------ l'adresse de la télé, pour le QR code
    private void surveillerReseau() {
        while (porte != null) {
            dormir(4000); String a = lireAdresses(); if (a.equals(adresses)) continue; adresses = a;
            Moteur m = moteur; if (m != null) try { m.envoyer(motAdresses()); } catch (IOException e) { /* il se rebranchera */ }
        }
    }
    private byte[] motAdresses() { byte[] t = ("port\t" + port + "\n" + adresses).getBytes(UTF8), b = new byte[1 + t.length]; b[0] = 3; System.arraycopy(t, 0, b, 1, t.length); return b; }
    private static String lireAdresses() {
        StringBuilder t = new StringBuilder();
        try {
            Enumeration<NetworkInterface> L = NetworkInterface.getNetworkInterfaces(); if (L == null) return "";
            List<String> lignes = new ArrayList<String>();
            for (NetworkInterface i : Collections.list(L)) { if (!i.isUp() || i.isLoopback()) continue; for (InetAddress a : Collections.list(i.getInetAddresses())) if (a instanceof java.net.Inet4Address && !a.isLoopbackAddress()) lignes.add(i.getName() + "\t" + a.getHostAddress() + "\n"); }
            Collections.sort(lignes); for (String l : lignes) t.append(l);
        } catch (IOException e) { /* pas de réseau */ } catch (RuntimeException e) { /* certains appareils se trompent */ }
        return t.toString();
    }

    // ------------------------------------------------------------------ petits outils
    private static String raison(int c) { switch (c) { case 200: return "OK"; case 204: return "No Content"; case 206: return "Partial Content"; case 302: return "Found"; case 304: return "Not Modified"; case 400: return "Bad Request"; case 403: return "Forbidden"; case 404: return "Not Found"; case 405: return "Method Not Allowed"; case 416: return "Range Not Satisfiable"; case 502: return "Bad Gateway"; case 503: return "Service Unavailable"; case 504: return "Gateway Timeout"; default: return "Error"; } }
    private static void entete(OutputStream out, int code, String tetes) throws IOException { out.write(("HTTP/1.1 " + code + " " + raison(code) + "\r\n" + tetes + "\r\n").getBytes(UTF8)); }
    private static void corps(OutputStream out, int code, String genre, byte[] b) throws IOException { entete(out, code, "Content-Type: " + genre + "\r\nContent-Length: " + b.length + "\r\nCache-Control: no-store\r\n"); out.write(b); }
    private static void texte(OutputStream out, int code, String t) throws IOException { corps(out, code, "text/plain; charset=utf-8", t.getBytes(UTF8)); out.flush(); }
    private static String parametre(String q, String nom) throws IOException { for (String x : q.split("&")) if (x.startsWith(nom + "=")) return URLDecoder.decode(x.substring(nom.length() + 1), "UTF-8"); return null; }
    private static String ligne(InputStream in) throws IOException { ByteArrayOutputStream b = null; byte[] t = new byte[256]; int n = 0, c; while ((c = in.read()) >= 0) { if (c == '\n') { if (b == null) return new String(t, 0, n > 0 && t[n - 1] == '\r' ? n - 1 : n, UTF8); b.write(t, 0, n); String l = b.toString("UTF-8"); return l.endsWith("\r") ? l.substring(0, l.length() - 1) : l; } if (n == t.length) { if (b == null) b = new ByteArrayOutputStream(); b.write(t, 0, n); n = 0; if (b.size() > 32000) throw new IOException("ligne trop longue"); } t[n++] = (byte) c; } return null; }
    private static int octet(InputStream in) throws IOException { int c = in.read(); if (c < 0) throw new EOFException(); return c; }
    static void remplir(InputStream in, byte[] b, int n) throws IOException { int o = 0; while (o < n) { int k = in.read(b, o, n - o); if (k < 0) throw new EOFException(); o += k; } }
    public static byte[] toutLire(InputStream in) throws IOException { try { ByteArrayOutputStream o = new ByteArrayOutputStream(65536); byte[] b = new byte[32768]; int n; while ((n = in.read(b)) >= 0) o.write(b, 0, n); return o.toByteArray(); } finally { in.close(); } }
    private static void entier(byte[] b, int o, int v) { b[o] = (byte) v; b[o + 1] = (byte) (v >> 8); b[o + 2] = (byte) (v >> 16); b[o + 3] = (byte) (v >> 24); }
    private static int lireEntier(byte[] b, int o) { return (b[o] & 255) | (b[o + 1] & 255) << 8 | (b[o + 2] & 255) << 16 | (b[o + 3] & 255) << 24; }
    private static void dormir(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }
    private static void clore(Socket s) { try { s.close(); } catch (IOException e) { /* déjà fermée */ } }
    private static String base64(byte[] b) { String A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; StringBuilder s = new StringBuilder(); for (int i = 0; i < b.length; i += 3) { int v = (b[i] & 255) << 16 | (i + 1 < b.length ? b[i + 1] & 255 : 0) << 8 | (i + 2 < b.length ? b[i + 2] & 255 : 0); s.append(A.charAt(v >> 18 & 63)).append(A.charAt(v >> 12 & 63)).append(i + 1 < b.length ? A.charAt(v >> 6 & 63) : '=').append(i + 2 < b.length ? A.charAt(v & 63) : '='); } return s.toString(); }
}
