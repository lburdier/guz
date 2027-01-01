import fr.guz.tele.Paquets;
import fr.guz.tele.Serveur;
import java.io.*;
import java.net.*;
import java.nio.file.*;
import java.util.*;

/** Le serveur de la télé, essayé sur un ordinateur : java -cp obj Essai <dossier préparé par assembler.js> <port> <dossier des sauvegardes> */
public class Essai {
    public static void main(String[] a) throws Exception {
        final Paquets paquets = new Paquets(); final File racine = new File(a[0]), garde = new File(a[2]); garde.mkdirs(); final String cle = a.length > 3 ? a[3] : "essai";
        Serveur s = new Serveur(new Serveur.Maison() {
            public InputStream ouvrir(Serveur.Fiche f, long debut) throws IOException { if (f.range.indexOf(':') > 0) return paquets.ouvrir(new File(racine.getParentFile(), "paquets"), f.range, debut); InputStream in = new FileInputStream(f.range.startsWith("/") ? new File(f.range) : new File(racine, f.range)); long n = 0; while (n < debut) n += in.skip(debut - n); return in; }
            public Map<String, byte[]> sauvegardes() { Map<String, byte[]> m = new TreeMap<>(); File[] L = garde.listFiles(); if (L != null) for (File f : L) if (f.getName().endsWith(".json")) try { m.put(f.getName(), Files.readAllBytes(f.toPath())); } catch (IOException e) { } return m; }
            public void sauver(String nom, byte[] c) throws IOException { Files.write(new File(garde, nom).toPath(), c); }
            public byte[] dehors(String u) throws IOException { HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection(); c.setConnectTimeout(6000); c.setReadTimeout(8000); return Serveur.toutLire(c.getInputStream()); }
            public void dire(String t) { System.out.println("[" + t + "]"); }
        }, cle, "essai");
        s.lireManifeste(new FileInputStream(new File(racine, "manifeste.txt")), paquets);
        int p = s.ouvrir(Integer.parseInt(a[1])); System.out.println("PRET http://localhost:" + p + "/_moteur/page?cle=" + cle); System.out.flush(); Thread.sleep(Long.MAX_VALUE);
    }
}
