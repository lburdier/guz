package fr.guz.jeu;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Prête l'image à partager, en lecture seule, à l'appli choisie par le joueur. Un seul fichier peut sortir d'ici. */
public class Partage extends ContentProvider {
    static final String NOM = "GUZ.png";
    private File image() { return new File(new File(getContext().getCacheDir(), "partage"), NOM); }
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return "image/png"; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        if (!"r".equals(mode) || !NOM.equals(u.getLastPathSegment())) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(image(), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u, String[] colonnes, String s, String[] a, String t) {
        if (colonnes == null) colonnes = new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        Object[] l = new Object[colonnes.length];
        for (int i = 0; i < l.length; i++) l[i] = OpenableColumns.DISPLAY_NAME.equals(colonnes[i]) ? NOM : OpenableColumns.SIZE.equals(colonnes[i]) ? (Object) image().length() : null;
        MatrixCursor c = new MatrixCursor(colonnes, 1); c.addRow(l); return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri u, String s, String[] a) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
}
