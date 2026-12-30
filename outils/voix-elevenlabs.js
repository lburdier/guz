'use strict';
// Refait les voix, les musiques et le public de GUZ avec TON compte ElevenLabs. Lance « Voix-ElevenLabs.bat ».
// Ta clé reste sur ce PC : elle n'est envoyée qu'à api.elevenlabs.io et n'est enregistrée nulle part.
const fs = require('fs'), path = require('path'), readline = require('readline');
const API = process.env.ELEVENLABS_URL || 'https://api.elevenlabs.io', PUB = path.join(__dirname, '..', 'public'), SORTIE = path.join(PUB, 'voix-elevenlabs'), DISTRIB = path.join(__dirname, 'distribution-voix.json');
const T = JSON.parse(fs.readFileSync(path.join(PUB, 'voix', 'textes.json'), 'utf8')), pause = (ms) => new Promise((r) => setTimeout(r, ms));
let cle = process.env.ELEVENLABS_API_KEY || '';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY }), lignes = [], attentes = [];
rl.on('line', (l) => { if (attentes.length) attentes.shift()(l); else lignes.push(l); });
function demander(q, cache) { process.stdout.write(q); if (cache && rl.terminal) { const e = rl._writeToOutput; rl._writeToOutput = () => {}; return new Promise((r) => attentes.push((l) => { rl._writeToOutput = e; process.stdout.write('\n'); r(l.trim()); })); } return new Promise((r) => (lignes.length ? r(lignes.shift().trim()) : attentes.push((l) => r(l.trim())))); }
async function appel(chemin, corps) {
  const r = await fetch(API + chemin, corps ? { method: 'POST', headers: { 'xi-api-key': cle, 'Content-Type': 'application/json' }, body: JSON.stringify(corps) } : { headers: { 'xi-api-key': cle } });
  if (r.ok) return corps ? Buffer.from(await r.arrayBuffer()) : r.json();
  let d = ''; try { const j = await r.json(), x = j.detail || j; d = typeof x === 'string' ? x : [x.status || x.code, x.message || JSON.stringify(x)].filter(Boolean).join(' : '); } catch { /* sans détail */ }
  throw Object.assign(new Error(`${r.status} ${d}`.trim()), { code: r.status, detail: d });
}
const parleFr = (v) => (v.labels && /^fr/i.test(v.labels.language || '')) || (v.verified_languages || []).some((l) => /^fr/i.test(l.language || l.locale || '')), accentFr = (v) => /french|parisian|français/i.test(((v.labels || {}).accent || '') + ' ' + (v.name || '') + ' ' + (v.description || '')) || /^fr/i.test((v.labels || {}).language || '');
function distribuer(voix) {
  const pris = new Map(), out = {};
  for (const [qui, f] of Object.entries(T.voix)) {
    const note = (v) => { const l = v.labels || {}, g = (l.gender || '').toLowerCase(), a = (l.age || '').toLowerCase().replace(/[- ]/g, '_'); return (g === f.genre ? 8 : g ? -20 : 0) + (accentFr(v) ? 6 : 0) + (parleFr(v) ? 2 : 0) + (a === f.age ? 3 : 0) - 5 * (pris.get(v.voice_id) || 0); };
    const v = voix.slice().sort((a, b) => note(b) - note(a))[0]; pris.set(v.voice_id, (pris.get(v.voice_id) || 0) + 1); out[qui] = { voix: v.name, id: v.voice_id, jeu: f.jeu };
  }
  return out;
}
// indications de jeu entre crochets : comprises par Eleven v4 et v3, retirées pour les modèles plus anciens
const JEU = { accueil: '[amused]', intro: '[announcer voice] [excited]', chrono: '[playful]', roquette: '[mischievously]', tomates: '[mischievously]', battle: '[dramatic]', boom: '[gasps]', scores: '[teasing]', final: '[cheerful]', serie: '[amazed]', temps: '[teasing]', danse: '[laughs]', cadeau: '[warmly]', remise: '[amazed]', eve: '[deadpan]', eveFaux: '[sighs]', entre: '[cheerful]', buzz: '[excited] [shouting]', bon: '[proudly]', faux: '[disappointed]', tomate: '[gasps]', gagne: '[ecstatic]', perd: '[sighs]', titre: '[playful]' };
const MODELES = ['eleven_v4', 'eleven_v3', 'eleven_multilingual_v2']; let iModele = 0;
const texteDe = (t) => (iModele < 2 && JEU[t.moment] ? JEU[t.moment] + ' ' : '') + t.dit;
const MUSIQUES = {
  accueil: [40, 'Instrumental TV game show lobby loop, funky slap bass, wah guitar, tight live drums, punchy brass section, 112 BPM, E minor, playful and warm, no vocals, seamless loop'],
  'accueil-noel': [40, 'Instrumental Christmas TV game show lobby, funky slap bass, live drums, brass section, sleigh bells, celesta and tubular bells, 112 BPM, joyful, no vocals, seamless loop'],
  suspense: [30, 'Instrumental quiz show thinking music, pulsing low strings, marimba ostinato, soft ticking percussion, rising tension, 104 BPM, D minor, sparse so a voice can be heard on top, no vocals, seamless loop'],
  battle: [40, 'Instrumental epic final duel, galloping strings, taiko drums, distorted guitars, heroic brass, 132 BPM, E minor, relentless, no vocals, seamless loop'],
  generique: [12, 'Instrumental TV game show opening titles, snare roll, harp glissando, big brass hits, triumphant final chord, 126 BPM, no vocals'],
  victoire: [8, 'Instrumental short victory fanfare, brass, timpani, choir, glittering bells, final held chord, no vocals'],
  annonce: [5, 'Instrumental short round announcement sting, snare roll then funky brass hits, no vocals'],
  danse: [6, 'Instrumental short disco groove, four on the floor, slap bass, funky guitar, brass stabs, 118 BPM, no vocals'],
};
const PUBLIC = {
  applaudir: [4, false, 'Studio audience of one hundred people applauding warmly in a television studio, then fading'],
  bravo: [6, false, 'Studio audience bursting into loud cheers, whistles and applause in a television studio, then fading'],
  deception: [3, false, 'Large studio audience going a disappointed long falling "ohhh" together'],
  surprise: [2.5, false, 'Large studio audience gasping an amazed rising "oooh" together'],
  brouhaha: [20, true, 'Quiet murmur of a studio audience chatting before a television show, indoor, no music, no distinct words'],
};
async function essayer(f) { for (let e = 0; ; e++) { try { return await f(); } catch (x) { if (/quota|credit/i.test(x.detail || '')) throw Object.assign(x, { fini: true }); if ((x.code === 429 || x.code >= 500 || !x.code) && e < 5) { await pause(1500 * 2 ** e); continue; } throw x; } } }
async function parler(id, t) {
  for (;;) {
    const m = MODELES[iModele], corps = { text: texteDe(t), model_id: m, voice_settings: iModele < 2 ? { stability: 0.4, similarity_boost: 0.8 } : { stability: 0.38, similarity_boost: 0.8, style: 0.45, use_speaker_boost: true }, ...(iModele < 2 ? { language_code: 'fr' } : {}) };
    try { return await essayer(() => appel(`/v1/text-to-speech/${encodeURIComponent(id)}?output_format=mp3_44100_128`, corps)); } catch (e) {
      if (iModele < 2 && [400, 403, 404, 422].includes(e.code) && /model|tier|plan|subscription/i.test(e.detail || '')) { iModele++; console.log(`\n  Le modèle ${m} n'est pas ouvert sur ton compte : je passe à ${MODELES[iModele]}.`); continue; }
      throw e;
    }
  }
}
const lireSolde = async () => { try { const s = await appel('/v1/user/subscription'); return { reste: s.character_limit - s.character_count, offre: s.tier || '' }; } catch { return null; } };   // clé sans ce droit
const oui = async (q) => /^o/i.test(await demander(q));

// ---------------------------------------------------------------- les voix
async function lesVoix(n) {
  let voix = [], page = null; do { const r = await appel('/v2/voices?page_size=100' + (page ? '&next_page_token=' + encodeURIComponent(page) : '')); voix = voix.concat(r.voices || []); page = r.has_more ? r.next_page_token : null; } while (page && voix.length < 1000);
  if (!voix.length) throw new Error('Aucune voix sur ce compte. Ajoute des voix françaises depuis la bibliothèque de voix, puis relance.');
  let D = null; try { D = JSON.parse(fs.readFileSync(DISTRIB, 'utf8')); } catch { /* première fois */ }
  if (!D || !Object.keys(T.voix).every((q) => D[q] && D[q].id)) { D = distribuer(voix); fs.writeFileSync(DISTRIB, JSON.stringify(D, null, 2)); }
  const nbFr = voix.filter(accentFr).length; console.log(`\n  ${voix.length} voix sur ton compte, dont ${nbFr} avec un accent français.`); if (nbFr < 4) console.log('  Conseil : ajoute des voix françaises depuis la bibliothèque ElevenLabs avant de continuer, sinon Guz aura un accent.');
  console.log('\n  Qui parle avec quelle voix :'); for (const [q, d] of Object.entries(D)) console.log(`    ${q.padEnd(10)} ${d.voix}`);
  console.log('\n  Pour changer une voix : ouvre outils\\distribution-voix.json, remplace son « id », puis relance.\n');
  fs.mkdirSync(SORTIE, { recursive: true }); const existe = (t) => fs.existsSync(path.join(SORTIE, t.fichier)), L = reste(n), total = nb(L);
  if (!L.length) { console.log('  Tout est déjà fait.'); return; }
  if (!await oui(`  Dépenser environ ${total} crédits de ton compte ? (o/n) : `)) { console.log('  Rien n\'a été dépensé.'); return; }
  let faits = 0; const index = () => fs.writeFileSync(path.join(SORTIE, 'index.json'), JSON.stringify({ moteur: 'elevenlabs', fichiers: Object.fromEntries(T.textes.filter(existe).map((t) => [t.qui + '|' + t.texte, t.fichier])) }));
  try { for (const t of L) { fs.writeFileSync(path.join(SORTIE, t.fichier), await parler(D[t.qui].id, t)); faits++; process.stdout.write(`\r  ${faits} sur ${L.length}   `); if (faits % 20 === 0) index(); } }
  catch (e) { index(); if (!e.fini && [400, 403, 404].includes(e.code) && /voice/i.test(e.detail || '')) { console.log(`\n  ElevenLabs refuse une voix : ${e.detail}\n  Ajoute-la à ton compte depuis la bibliothèque de voix (cherche le nom affiché plus haut), puis relance. ${faits} phrases sont déjà prêtes.`); return; } if (e.fini) { console.log(`\n  Plus de crédits. ${faits} voix sont prêtes et déjà utilisées par le jeu ; relance le mois prochain pour la suite.`); return; } throw e; }
  index(); console.log(`\n  ${faits} voix ajoutées. Recharge la page de la télé pour les entendre.`);
}
const reste = (n) => T.textes.filter((t) => ['presentateurs', 'personnages', 'questions'].slice(0, n).includes(t.groupe) && !fs.existsSync(path.join(SORTIE, t.fichier))), nb = (L) => L.reduce((s, t) => s + texteDe(t).length, 0);

// ---------------------------------------------------------------- les musiques et le public
async function lesSons(quoi) {
  const dos = path.join(PUB, 'musique-elevenlabs'), fi = path.join(dos, 'index.json'); fs.mkdirSync(dos, { recursive: true }); let I = {}; try { I = JSON.parse(fs.readFileSync(fi, 'utf8')); } catch { /* première fois */ }
  const L = Object.entries(quoi === 'musique' ? MUSIQUES : PUBLIC).filter(([k]) => !I[k]); if (!L.length) { console.log('  Tout est déjà fait. Pour refaire un son, supprime-le de public\\musique-elevenlabs\\index.json.'); return; }
  if (!await oui(`  ${L.length} sons à créer. Je m'arrête après le premier pour te dire ce qu'il a coûté. On y va ? (o/n) : `)) { console.log('  Rien n\'a été dépensé.'); return; }
  const avant = await lireSolde(); let modeleSon = 'eleven_text_to_sound_v3', n = 0;
  for (const [k, v] of L) {
    let b; try {
      if (quoi === 'musique') b = await essayer(() => appel('/v1/music?output_format=mp3_44100_128', { prompt: v[1], music_length_ms: Math.max(3000, v[0] * 1000), model_id: 'music_v2_5', force_instrumental: true }));
      else { const c = () => ({ text: v[2], duration_seconds: v[0], loop: v[1], prompt_influence: 0.5, model_id: modeleSon }); try { b = await essayer(() => appel('/v1/sound-generation?output_format=mp3_44100_128', c())); } catch (e) { if (modeleSon.endsWith('v3') && /model/i.test(e.detail || '')) { modeleSon = 'eleven_text_to_sound_v2'; b = await essayer(() => appel('/v1/sound-generation?output_format=mp3_44100_128', c())); } else throw e; } }
    } catch (e) {
      if (e.fini) { console.log(`\n  Plus de crédits. ${n} sons sont prêts.`); return; }
      if (quoi === 'musique' && [401, 402, 403].includes(e.code)) { console.log(`\n  ElevenLabs refuse la musique : ${e.detail || e.code}. Elle demande une offre payante. Les musiques livrées avec le jeu restent en place.`); return; }
      throw e;
    }
    fs.writeFileSync(path.join(dos, k + '.mp3'), b); I[k] = { fichier: k + '.mp3', ...(k === 'brouhaha' || (quoi === 'musique' && v[0] >= 30) ? { boucle: true, fondu: 1.4 } : {}) }; fs.writeFileSync(fi, JSON.stringify(I, null, 1)); n++; console.log(`  ${k} : fait`);
    if (n === 1 && L.length > 1) { const s = await lireSolde(), c = avant && s ? avant.reste - s.reste : null; if (!await oui(`  ${c != null ? `Coût du premier : ${c} crédits, il t'en reste ${s.reste}.` : 'Regarde ton solde sur elevenlabs.io.'} Je continue avec les ${L.length - 1} autres ? (o/n) : `)) return; }
  }
  console.log(`\n  ${n} sons ajoutés. Recharge la page de la télé pour les entendre.`);
}
(async () => {
  console.log('\n  GUZ — voix, musiques et public avec ElevenLabs\n  ----------------------------------------------\n');
  if (!cle) { console.log('  Ta clé : sur elevenlabs.io, menu « Developers », « API Keys ». Elle ne s\'affiche pas quand tu la colles.\n'); cle = await demander('  Colle ta clé puis Entrée : ', true); }
  if (!cle) throw new Error('Pas de clé.');
  await appel('/v2/voices?page_size=1'); const s = await lireSolde(); if (s) console.log(`  Il te reste ${s.reste} crédits.\n`);
  console.log(`  1. Voix de Guz et Ève : environ ${nb(reste(1))} crédits\n  2. Voix de Guz, Ève et des 15 personnages : environ ${nb(reste(2))}\n  3. Toutes les voix, avec Guz qui lit les questions : environ ${nb(reste(3))}\n  4. Les musiques du jeu (offre payante ElevenLabs)\n  5. Le public : applaudissements, clameurs, brouhaha`);
  const n = Number(await demander('\n  Ton choix (1 à 5, Entrée pour annuler) : ')); if (n >= 1 && n <= 3) await lesVoix(n); else if (n === 4) await lesSons('musique'); else if (n === 5) await lesSons('public'); else console.log('  Rien n\'a été dépensé.');
})().catch((e) => { console.log('\n  Ça n\'a pas marché : ' + (e.code === 401 ? 'clé refusée. Vérifie-la, et ses droits : Text to Speech, Voices, Music, Sound Effects, User (lecture).' : e.message)); process.exitCode = 1; }).finally(() => rl.close());
