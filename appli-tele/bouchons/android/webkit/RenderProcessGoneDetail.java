package android.webkit;
/** présent sur les télés à partir d'Android 8, absent des outils d'ici : ce bouchon ne sert qu'à compiler, il ne va pas dans l'appli */
public abstract class RenderProcessGoneDetail { public abstract boolean didCrash(); public abstract int rendererPriorityAtExit(); }
