'use strict';
// Lecture des dossiers de thèmes.
// Un thème = un dossier dans /themes. Il peut contenir :
//   - theme.json  (facultatif) : nom, emoji, couleur, description, questions écrites…
//   - couverture.jpg (facultatif) : l'image du thème. Sans elle, le jeu prend public/visuels/<dossier>.jpg ou une image générique.
//   - des fichiers audio nommés « Artiste - Titre.mp3 » : chaque fichier devient une question de blind test.
const fs = require('fs');
const path = require('path');

const AUDIO = new Set(['.mp3', '.wav', '.ogg', '.oga', '.m4a', '.aac', '.flac', '.opus']);
const COULEURS = ['#FF4B3A', '#FFD23F', '#2EE6C5', '#FF7AC6', '#7C8CFF', '#9BE564', '#FF9F1C', '#5CC8FF'];

function lireJson(fichier) {
  try {
    return JSON.parse(fs.readFileSync(fichier, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    return { _erreur: e.message };
  }
}

function nomDepuisDossier(d) {
  const s = d.replace(/[-_]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// « 03 - Jul - Tchikita (Clip officiel).mp3 »  ->  { artiste: 'Jul', titre: 'Tchikita' }
function decoderPiste(fichier) {
  let base = fichier.replace(/\.[^.]+$/, '').replace(/_/g, ' ');
  base = base.replace(/\s*[([][^)\]]*(official|officiel|clip|video|vidéo|audio|lyrics?|paroles|visuali[sz]er|remaster\w*|\bhd\b|\b4k\b|\bhq\b)[^)\]]*[)\]]/gi, '');
  base = base.replace(/^\s*\d{1,2}\s*[-.)]\s+/, '');
  base = base.replace(/\s+(4k|hd|hq)\s*$/i, '');
  base = base.replace(/\s+/g, ' ').trim();
  const i = base.indexOf(' - ');
  if (i > 0) return { artiste: base.slice(0, i).trim(), titre: base.slice(i + 3).trim() };
  return { artiste: '', titre: base };
}

function couleurAuto(id) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COULEURS[h % COULEURS.length];
}

function chargerThemes(racine) {
  const themes = [];
  if (!fs.existsSync(racine)) return themes;
  for (const d of fs.readdirSync(racine, { withFileTypes: true })) {
    if (!d.isDirectory() || d.name.startsWith('.') || d.name.startsWith('_')) continue;
    const dossier = path.join(racine, d.name);
    const fj = path.join(dossier, 'theme.json');
    const cfg = fs.existsSync(fj) ? lireJson(fj) : {};
    const id = d.name;
    const t = {
      id,
      nom: String(cfg.nom || nomDepuisDossier(id)),
      emoji: cfg.emoji ? String(cfg.emoji) : '',
      couleur: /^#[0-9a-f]{6}$/i.test(cfg.couleur || '') ? cfg.couleur : couleurAuto(id),
      description: String(cfg.description || ''),
      depart: cfg.depart === 'debut' ? 'debut' : 'hasard',
      couverture: ['couverture.jpg', 'couverture.jpeg', 'couverture.png', 'couverture.webp'].find((f) => fs.existsSync(path.join(dossier, f))) || null,
      saison: cfg.saison || null,
      pourTous: cfg.pourTous === true,                                   // ses questions peuvent servir de renfort à la Bataille finale
      ambiance: cfg.ambiance && typeof cfg.ambiance === 'object' ? { couleurs: (Array.isArray(cfg.ambiance.couleurs) ? cfg.ambiance.couleurs : []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 2), motif: String(cfg.ambiance.motif || '') } : null,   // lumières et image du grand mur
      ordre: Number.isFinite(cfg.ordre) ? cfg.ordre : 50,
      leurres: Array.isArray(cfg.leurres) ? cfg.leurres.map(String) : [],
      enLigne: cfg.enLigne === true && Array.isArray(cfg.leurres) ? cfg.leurres.map((l) => decoderPiste(l + '.x')).filter((p) => p.titre && p.artiste) : [],   // titres dont l'extrait vient de Deezer
      questions: [],
      pistes: [],
      erreur: cfg._erreur || null,
    };
    (Array.isArray(cfg.questions) ? cfg.questions : []).forEach((q, i) => {
      if (!q || !q.q || !q.bonne || !Array.isArray(q.fausses) || !q.fausses.length) return;
      t.questions.push({
        id: id + '#' + i,
        type: 'texte',
        q: String(q.q),
        bonne: String(q.bonne),
        variantes: (Array.isArray(q.variantes) ? q.variantes : []).map(String).slice(0, 8),
        fausses: [...new Set(q.fausses.map(String))].filter((x) => x !== String(q.bonne)).slice(0, 24),
        info: q.info ? String(q.info) : '',
        visuel: q.visuel === true || undefined,
        photo: q.photo ? String(q.photo) : undefined,
        image: q.image && String(q.image).startsWith('/visuels/') ? (fs.existsSync(path.join(racine, '..', 'public', path.normalize(String(q.image)))) ? String(q.image) : null) : q.image && fs.existsSync(path.join(dossier, path.basename(String(q.image)))) ? path.basename(String(q.image)) : null,
      });
    });
    const surcharges = cfg.pistes && typeof cfg.pistes === 'object' ? cfg.pistes : {};
    const fichiers = fs.readdirSync(dossier).sort(), mp3 = new Set(fichiers.filter((f) => /\.mp3$/i.test(f)).map((f) => f.slice(0, -4)));
    for (const f of fichiers) {
      if (!AUDIO.has(path.extname(f).toLowerCase()) || (/\.wav$/i.test(f) && mp3.has(f.slice(0, -4)))) continue;      // le même air en double : le mp3 suffit
      const meta = Object.assign(decoderPiste(f), surcharges[f] || {});
      if (!meta.titre) continue;
      t.pistes.push({ id: id + '/' + f, type: 'audio', fichier: f, titre: String(meta.titre), artiste: String(meta.artiste || '') });
    }
    if (!t.emoji) t.emoji = t.pistes.length && !t.questions.length ? '🎵' : '❓';
    themes.push(t);
  }
  themes.sort((a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom, 'fr'));
  return themes;
}

module.exports = { chargerThemes, decoderPiste, AUDIO };
