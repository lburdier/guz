package fr.guz.tele;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Les données du jeu (décors, personnages, voix, musiques, images). L'appli à installer ne pèse que quelques mégas :
 * elle va les chercher au premier lancement, en quelques gros fichiers. Une coupure ne fait rien perdre, on reprend où on en était.
 * Chaque fichier est contrôlé avant de servir, et porte son empreinte dans son nom : une nouvelle version ne recharge que ce qui a changé.
 */
public final class Paquets {
    public static final class Paquet {
        public final String nom, empreinte; public final long taille;
        public Paquet(String nom, long taille, String empreinte) { this.nom = nom; this.taille = taille; this.empreinte = empreinte; }
        public String fichier() { return nom + "-" + empreinte.substring(0, 12) + ".pack"; }
    }
    public interface Suivi {
        /** appelé une dizaine de fois par seconde au plus */
        void avance(long fait, long total);
        /** la liaison est coupée, on réessaie tout seul */
        void attend(int essai);
        boolean arrete();
    }
    /** il n'y a pas assez de place : combien il en manque */
    public static final class PlusDePlace extends IOException { public final long manque; public PlusDePlace(long m) { super("place"); manque = m; } }

    public final List<Paquet> liste = new ArrayList<Paquet>();
    public final List<String> sources = new ArrayList<String>();
    private static final long MARGE = 24L * 1000 * 1000;

    /** une ligne de la liste des fichiers qui parle des paquets : « #source TAB adresse » ou « #paquet TAB nom TAB poids TAB empreinte » */
    public void lireLigne(String l) {
        String[] c = l.split("\t"); if (c.length == 2 && c[0].equals("#source")) sources.add(c[1]); else if (c.length == 4 && c[0].equals("#paquet")) liste.add(new Paquet(c[1], Long.parseLong(c[2]), c[3]));
    }
    public Paquet trouver(String nom) { for (Paquet p : liste) if (p.nom.equals(nom)) return p; return null; }
    public long total() { long t = 0; for (Paquet p : liste) t += p.taille; return t; }
    /** ce qui est déjà là, en comptant les morceaux d'un téléchargement interrompu */
    public long fait(File d) { long t = 0; for (Paquet p : liste) t += complet(d, p) ? p.taille : Math.min(p.taille, morceau(d, p).length()); return t; }
    public boolean complet(File d) { for (Paquet p : liste) if (!complet(d, p)) return false; return true; }
    private static boolean complet(File d, Paquet p) { File f = new File(d, p.fichier()); return f.isFile() && f.length() == p.taille; }
    private static File morceau(File d, Paquet p) { return new File(d, p.fichier() + ".morceau"); }

    /** le meilleur endroit où ranger : là où c'est déjà commencé, sinon le premier qui a la place. Une clé USB branchée à la télé compte aussi. */
    public File choisir(List<File> endroits) throws PlusDePlace {
        File mieux = null; long manque = Long.MAX_VALUE;
        for (File d : endroits) if (d != null && (d.isDirectory() || d.mkdirs()) && complet(d)) return d;
        for (File d : endroits) {
            if (d == null || !d.isDirectory() || !d.canWrite()) continue; long m = total() - fait(d) + MARGE - d.getUsableSpace() - perime(d); if (m <= 0) { if (mieux == null || fait(d) > fait(mieux)) mieux = d; } else manque = Math.min(manque, m);
        }
        if (mieux == null) throw new PlusDePlace(manque == Long.MAX_VALUE ? total() : manque); return mieux;
    }
    /** les paquets d'une version précédente, qu'on efface avant de charger les nouveaux */
    private long perime(File d) { long t = 0; for (File f : vieux(d)) t += f.length(); return t; }
    private List<File> vieux(File d) {
        List<File> r = new ArrayList<File>(); File[] L = d.listFiles(); if (L == null) return r;
        for (File f : L) { String n = f.getName(); if (!n.endsWith(".pack") && !n.endsWith(".pack.morceau")) continue; boolean bon = false; for (Paquet p : liste) if (n.startsWith(p.fichier())) bon = true; if (!bon) r.add(f); }
        return r;
    }

    /** charge tout ce qui manque. Revient quand c'est fini, ou lance une erreur après plusieurs essais sans avancer. */
    public void charger(File d, Suivi s) throws IOException {
        for (File f : vieux(d)) f.delete();
        for (Paquet p : liste) {
            int rate = 0, faux = 0; long avant = -1;
            while (!complet(d, p)) {
                if (s.arrete()) return; File m = morceau(d, p);
                try {
                    un(d, p, s, sources.get((rate + faux) % sources.size()));
                    if (s.arrete()) return;
                    if (m.length() == p.taille) { if (p.empreinte.equals(empreinte(m))) { if (!m.renameTo(new File(d, p.fichier()))) throw new IOException("écriture refusée"); } else { m.delete(); if (++faux > 2) throw new IOException("fichier abîmé : " + p.nom); } }
                } catch (IOException e) {
                    if (s.arrete()) return; if (d.getUsableSpace() < 3000000L) throw new PlusDePlace(total() - fait(d) + MARGE); if (faux > 2) throw e;
                    long la = m.length(); if (la > avant) rate = 0; avant = la; if (++rate > 5) throw e; s.attend(rate); dormir(Math.min(9000, 700L * rate * rate));
                }
            }
        }
    }
    private void un(File d, Paquet p, Suivi s, String source) throws IOException {
        File m = morceau(d, p); long la = m.length(); if (la > p.taille) { m.delete(); la = 0; } if (la == p.taille) return;
        HttpURLConnection c = (HttpURLConnection) new URL(source + p.fichier()).openConnection(); c.setConnectTimeout(12000); c.setReadTimeout(20000); c.setRequestProperty("User-Agent", "GUZ-TV"); c.setRequestProperty("Accept-Encoding", "identity"); if (la > 0) c.setRequestProperty("Range", "bytes=" + la + "-");
        try {
            int code = c.getResponseCode(); if (code == 416) { m.delete(); return; } if (code != 200 && code != 206) throw new IOException("réponse " + code);
            if (code == 200) la = 0;      // ce serveur ne sait pas reprendre : on recommence ce fichier
            InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(m, la > 0);
            try {
                byte[] b = new byte[65536]; int n; long base = 0, dit = 0; for (Paquet q : liste) if (q != p) base += complet(d, q) ? q.taille : morceau(d, q).length();
                while ((n = in.read(b)) >= 0) { if (s.arrete()) return; if (la + n > p.taille) throw new IOException("trop long"); out.write(b, 0, n); la += n; long t = System.nanoTime() / 1000000L; if (t - dit > 120) { dit = t; s.avance(base + la, total()); } }
                if (la < p.taille) throw new IOException("coupure"); out.getFD().sync(); s.avance(base + la, total());
            } finally { out.close(); in.close(); }
        } finally { c.disconnect(); }
    }
    static String empreinte(File f) throws IOException {
        try {
            MessageDigest h = MessageDigest.getInstance("SHA-256"); InputStream in = new FileInputStream(f); try { byte[] b = new byte[131072]; int n; while ((n = in.read(b)) > 0) h.update(b, 0, n); } finally { in.close(); }
            StringBuilder t = new StringBuilder(); for (byte x : h.digest()) t.append(String.format(Locale.ROOT, "%02x", x & 255)); return t.toString();
        } catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e.toString()); }
    }
    private static void dormir(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }

    /** ouvre un fichier rangé dans un paquet, « nom:position » */
    public InputStream ouvrir(File d, String range, long debut) throws IOException {
        int i = range.indexOf(':'); Paquet p = trouver(range.substring(0, i)); if (p == null) throw new IOException("paquet inconnu : " + range);
        FileInputStream in = new FileInputStream(new File(d, p.fichier())); in.getChannel().position(Long.parseLong(range.substring(i + 1)) + debut); return in;
    }
}
