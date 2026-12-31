package fr.guz.jeu;

import android.view.KeyEvent;

/** GUZ sur une Android TV : le PC dessine le jeu, la télé montre l'image et le son. La télécommande sert à commencer, à faire pause et à revenir. */
public class TeleActivity extends MainActivity {
    @Override protected String accueil() { return "https://appassets.androidplatform.net/tele.html"; }
    @Override protected boolean estTele() { return true; }

    /** les touches de la télécommande, sous un nom que la page comprend */
    private static String nom(int touche) {
        switch (touche) {
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER: case KeyEvent.KEYCODE_NUMPAD_ENTER: case KeyEvent.KEYCODE_BUTTON_A: return "ok";
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: case KeyEvent.KEYCODE_MEDIA_PLAY: case KeyEvent.KEYCODE_MEDIA_PAUSE: case KeyEvent.KEYCODE_BUTTON_START: return "pause";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "gauche"; case KeyEvent.KEYCODE_DPAD_RIGHT: return "droite"; case KeyEvent.KEYCODE_DPAD_UP: return "haut"; case KeyEvent.KEYCODE_DPAD_DOWN: return "bas";
            case KeyEvent.KEYCODE_MENU: case KeyEvent.KEYCODE_BUTTON_SELECT: case KeyEvent.KEYCODE_INFO: return "menu";
            case KeyEvent.KEYCODE_DEL: return "efface";
            default: return touche >= KeyEvent.KEYCODE_0 && touche <= KeyEvent.KEYCODE_9 ? String.valueOf(touche - KeyEvent.KEYCODE_0) : null;
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        String n = nom(e.getKeyCode()); if (n == null) return super.dispatchKeyEvent(e);
        if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) prevenir("window.surTouche && surTouche('" + n + "')");
        return true;
    }
}
