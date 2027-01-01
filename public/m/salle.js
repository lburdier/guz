// GUZ — sur le téléphone : la salle d'attente et son bouton « Prêt », le départ, l'instant atout, les vies de la Roquette, l'énergie de la Bataille, et le mode d'emploi de chaque mini-jeu.
import { QUAND } from '/commun/moment.js';
import { TUTOS } from '/commun/essai.js';
const COEUR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.800C5 16 2.500 12.400 2.500 8.600 2.500 5.700 4.700 3.700 7.300 3.700c2 0 3.700 1.100 4.700 2.900 1-1.800 2.700-2.900 4.700-2.900 2.600 0 4.800 2 4.800 4.900 0 3.800-2.500 7.400-9.500 12.200z"/></svg>';
export function creerSalle({ D, esc, ic, nu, ficheDe, moiId, coffre, dessinBuzzer, monBuzzer, duree, resumeJeux, horsJeu, MANCHES, NOMS, enumerer, maintenant }) {
  const moi_ = (id) => id === moiId(), coul = (j) => D.couleurs[j.couleur];
  const attendus = (e) => e.joueurs.filter((j) => j.connecte && !j.pret && j.id !== e.meneurId), nomsDe = (L) => enumerer(L.map((j) => esc(j.nom)));
  /** les vies : `n` cœurs pleins sur `max` ; `perdue` : le dernier vient de se briser */
  const vies = (n, max, perdue) => `<em class="vies" role="img" aria-label="${n} vie${n > 1 ? 's' : ''} sur ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'la' : perdue && i === n ? 'perdue' : ''}">${COEUR}</i>`).join('')}</em>`;
  const viesDe = (e, id) => { const m = e.manche, v = (m && m.vies) || {}; return v[id] == null ? (m && m.viesMax) || 2 : v[id]; }, maxDe = (e) => (e.manche && e.manche.viesMax) || 2;

  return {
    vies, viesDe, attendus,
    // ---------------------------------------------------------------- en attendant la partie
    accueil(e, moi) {
      const p = ficheDe(moi), chef = e.meneurId === moiId(), f = e.reglages.nb || 5, a = D.atouts[moi.atoutId] || p.atout;
      if (e.depart) { const k = Math.max(1, Math.ceil((e.depart.finA - maintenant()) / 1000 * (e.vitesse || 1))); return `<p class="grand jaune">La partie commence</p><p class="chiffre compte-depart" data-cle="c${k}">${k}</p><p class="note">Pose ta boisson, et regarde la télé.</p>`; }
      const etat_ = (j) => (!j.connecte ? 'Reconnexion…' : j.id === e.meneurId ? 'Meneur' : j.pret ? 'Prêt' : j.tenue ? 'S\'habille' : 'Pas encore prêt');
      return `<div class="moi-salle"><img class="ma-carte" src="${p.carte}" alt=""><div><p class="grand jaune">${esc(p.nom)}</p><p class="ma-replique">« ${esc(p.lignes.entre[moiId().charCodeAt(0) % p.lignes.entre.length])} »</p><button class="bouton petit" data-a="modifier">Changer de tenue</button></div></div>
        <div class="presents">${e.joueurs.map((j) => `<div class="${j.pret || (j.id === e.meneurId && j.connecte) ? 'pret' : j.tenue ? 'tenue' : ''} ${j.connecte ? '' : 'parti'} ${moi_(j.id) ? 'moi' : ''}" style="--c:${coul(j)}"><img src="${ficheDe(j).tete}" alt=""><p><b>${esc(j.nom)}</b><small>${etat_(j)}</small></p><i>${j.pret ? nu('bon') : j.tenue ? nu('habits') : j.id === e.meneurId ? nu('couronne') : ''}</i></div>`).join('')}</div>
        ${chef ? `<div class="manches vitre"><div class="pas"><button data-a="nb-moins" aria-label="Une manche de moins" ${f > 1 ? '' : 'aria-disabled="true"'}>−</button><p><b>${f}</b> manche${f > 1 ? 's' : ''}<small>environ ${duree(f)}</small></p><button data-a="nb-plus" aria-label="Une manche de plus" ${f < 15 ? '' : 'aria-disabled="true"'}>+</button></div>
            <div class="raccourcis-nb">${[[2, 'Express'], [5, 'Normale'], [8, 'Longue'], [10, 'Dix']].map(([n, t]) => `<button data-a="nb" data-nb="${n}" aria-pressed="${f === n}">${t}</button>`).join('')}</div></div>
          <button class="bascule jeux" data-a="jeux"><span><b>Mini-jeux</b><small>${resumeJeux(e)}</small></span><em class="piles">${Object.keys(NOMS).filter((t) => !horsJeu(e, t)).slice(0, 4).map((t) => `<img src="${MANCHES[t]}" alt="">`).join('')}</em></button>
          <button class="bascule" data-a="aide" data-v="${e.reglages.aide ? 0 : 1}" role="switch" aria-checked="${!!e.reglages.aide}"><span><b>Ève explique les règles</b><small>Une minute, au début de la partie</small></span><i></i></button>` : ''}
        <button class="bascule mon-atout" data-a="atouts">${ic(a.emoji)}<span><b>Ton atout : ${esc(a.nom)}</b><small>${esc(a.desc)}</small></span><em>Changer</em></button>
        <div class="raccourcis trois"><button data-a="essais"><img src="${MANCHES.ballon}" alt=""><span><b>S'entraîner</b><small>Essaie les mini-jeux</small></span></button><button data-a="buzzers">${dessinBuzzer()}<span><b>Mon buzzer</b><small>${esc(monBuzzer())}</small></span></button><button data-a="collection"><img src="/visuels/r/couronne.webp" alt=""><span><b>Ma collection</b><small>${coffre.combien()} sur ${D.recompenses.length}</small></span></button></div>
        <button class="bouton discret" data-a="inviter">Inviter quelqu'un avec un code</button>${coffre.lienAppli()}`;
    },
    /** le grand bouton du bas : « Je suis prêt », ou « Lancer la partie » pour le meneur */
    piedAccueil(e, moi) {
      if (e.depart) return ''; const chef = e.meneurId === moiId(), L = attendus(e);
      if (chef) return `<button class="bouton gros rouge lancer ${L.length ? 'attend' : ''}" data-a="lancer"><b>${L.length ? 'Lancer la partie' : e.joueurs.length > 1 ? 'Tout le monde est prêt : on y va !' : 'Lancer la partie'}</b>${L.length ? `<small>On attend ${nomsDe(L)}</small>` : ''}</button>`;
      return `<button class="bouton gros pret" data-a="pret" aria-pressed="${!!moi.pret}"><i>${nu('bon')}</i><b>${moi.pret ? 'Tu es prêt' : 'Je suis prêt'}</b><small>${moi.pret ? (L.length ? `On attend ${nomsDe(L)}` : 'La partie va commencer') : 'Prends ton temps pour ta tenue'}</small></button>`;
    },
    feuilleLancer(e) { const L = attendus(e); return `<div class="carte"><h2>${L.length > 1 ? `${nomsDe(L)} ne sont pas prêts` : `${nomsDe(L)} n'est pas prêt`}</h2><p>${L.some((j) => j.tenue) ? 'Quelqu\'un choisit encore sa tenue. ' : ''}Chacun appuie sur « Je suis prêt » sur son téléphone.</p><button class="bouton" data-a="fermer">J'attends</button><button class="bouton discret" data-a="lancer-force">Lancer quand même</button></div>`; },
    /** choisir son atout, avec ses mots : ce qu'il fait, et quand le jouer */
    feuilleAtouts(moi) { return `<div class="carte grande"><h2>Ton atout</h2><p>Tu le joues quand tu veux, pendant la partie. Il revient toutes les trois manches.</p><div class="liste-atouts">${Object.entries(D.atouts).map(([id, a]) => `<button data-a="atout-choisi" data-id="${id}" aria-pressed="${moi.atoutId === id}">${ic(a.emoji)}<span><b>${esc(a.nom)}</b><small>${esc(a.desc)}</small><em>${esc(QUAND[id] || '')}</em></span></button>`).join('')}</div><button class="bouton" data-a="fermer">C'est bon</button></div>`; },
    feuilleEssais: () => `<div class="carte grande"><h2>S'entraîner</h2><p>Choisis un mini-jeu. C'est pour de faux : rien ne compte.</p><div class="grille-jeux essais">${Object.keys(NOMS).map((t) => `<button data-a="essai" data-t="${t}"><img src="${MANCHES[t]}" alt=""><b>${NOMS[t]}</b><small>Essayer</small></button>`).join('')}</div><button class="bouton" data-a="fermer">Fermer</button></div>`,

    // ---------------------------------------------------------------- la règle d'une manche, en trois lignes, et de quoi s'essayer pendant qu'Ève explique
    regle(e, m) { const T = TUTOS[m.type]; return `<span class="etiquette">Manche ${e.mancheIndex + 1} sur ${e.manches.length}</span><p class="grand jaune">${NOMS[m.type]}</p><ol class="etapes">${T.etapes.map((t) => `<li>${esc(t)}</li>`).join('')}</ol><button class="bouton gros" data-a="essai" data-t="${m.type}">Essayer, pour de faux</button>${m.type === 'roquette' ? `<div class="mes-vies">${vies(2, 2)}<small>Tes vies</small></div>` : ''}`; },
    piedEssai: (e) => `<div class="pied-essai"><p><b>Essai</b><small>Rien ne compte</small></p>${['resultat', 'boom'].includes(e.phase) ? '<button class="bouton" data-a="essai-encore">Encore</button>' : ''}<button class="bouton discret" data-a="essai-fin">${['resultat', 'boom'].includes(e.phase) ? 'J\'ai compris' : 'Arrêter'}</button></div>`,

    // ---------------------------------------------------------------- l'instant atout
    instant(e, moi) {
      const I = e.instant || { faits: {}, pour: [], rendus: [] }, a = D.atouts[moi.atoutId], fait = I.faits[moi.id], barre = `<div class="barre"><i data-fin="${I.finA}" data-duree="${I.duree}"></i></div>`, tete = '<span class="etiquette">L\'instant atout</span>';
      if (!I.pour.includes(moi.id)) { const R = (e.recharges || []).find((k) => k > e.mancheIndex + 1); return tete + `<p class="grand">${moi.atout ? 'Garde le tien pour plus tard' : 'Tu as déjà joué le tien'}</p><p class="note">${moi.atout ? 'Il ne sert pas dans la Battle finale.' : R ? `Il revient à la manche ${R + 1}.` : 'Regarde ce que préparent les autres.'}</p>`; }
      if (fait) return tete + `<p class="grand ${fait === 'joue' ? 'menthe' : ''}">${fait === 'joue' ? 'C\'est joué !' : 'Tu le gardes'}</p><p class="note">${fait === 'joue' ? 'Regarde la télé.' : 'Il clignotera quand ce sera le bon moment.'}</p>`;
      const cibles = e.joueurs.filter((j) => j.id !== moi.id && j.connecte).sort((x, y) => y.score - x.score);
      return tete + `<div class="grand-atout">${ic(a.emoji)}<p class="grand jaune">${esc(a.nom)}</p><p class="note">${esc(a.desc)}</p>${(I.rendus || []).includes(moi.id) ? '<p class="revenu">Il est revenu : profites-en</p>' : ''}</div>${barre}`
        + (a.cible ? `<p class="note"><b>Sur qui ?</b></p><div class="victimes">${cibles.map((j) => `<button class="victime" data-a="atout-go" data-id="${j.id}" style="--c:${coul(j)}"><b>${j.score}</b><img src="${ficheDe(j).tete}" alt=""><span>${esc(j.nom)}</span></button>`).join('')}</div>` : '<button class="bouton gros menthe" data-a="atout-go">Je le joue maintenant</button>')
        + '<button class="bouton discret" data-a="garder">Je le garde</button>';
    },

    // ---------------------------------------------------------------- la Roquette : qui la porte, et combien de vies il reste à chacun
    roquette(e, moi) {
      const L = e.joueurs.filter((j) => j.connecte), n = viesDe(e, moi.id), max = maxDe(e), porteur = e.joueurs.find((j) => j.id === e.porteurId);
      return `<div class="mes-vies ${n < 1 ? 'mort' : ''}">${vies(n, max)}<small>${n > 1 ? `Il te reste ${n} vies` : n === 1 ? 'Plus qu\'une vie' : 'Tu n\'as plus de vie'}</small></div><p class="grand">${n < 1 ? 'Tu regardes les autres' : `La roquette est sur ${porteur ? esc(porteur.nom) : 'quelqu\'un'}`}</p><div class="rang-vies">${L.map((j) => { const v = viesDe(e, j.id); return `<div class="${j.id === e.porteurId ? 'porte' : ''} ${v < 1 ? 'hors' : ''}" style="--c:${coul(j)}"><img src="${ficheDe(j).tete}" alt=""><b>${moi_(j.id) ? 'Toi' : esc(j.nom)}</b>${vies(v, max)}${j.id === e.porteurId ? `<i class="fusee">${nu('roquette')}</i>` : ''}</div>`; }).join('')}</div>`;
    },
    surMoi(e, moi) { const n = viesDe(e, moi.id); return `<div class="alerte sur-moi"><span>${nu('roquette')} La roquette est sur toi !</span>${vies(n, maxDe(e))}</div>`; },
    boom(e, moi) {
      const b = e.boom || {}, max = maxDe(e), n = viesDe(e, moi.id), touche = b.victimeId === moi.id, prime = b.primes && b.primes[moi.id], victime = e.joueurs.find((j) => j.id === b.victimeId), nom = victime ? esc(victime.nom) : 'Quelqu\'un';
      const haut = touche ? (b.protege ? '<p class="grand menthe">Ta carapace a tenu !</p>' : `<p class="grand rouge">Boum !</p>${b.malus ? `<p class="chiffre moins">−${b.malus}</p>` : ''}`) : `<p class="grand">Boum sur ${nom}</p>`;
      return haut + `<div class="mes-vies grandes ${n < 1 ? 'mort' : ''}">${vies(n, max, touche && !b.protege)}<small>${n < 1 ? 'Plus de vie : tu ne joues plus cette manche' : touche && !b.protege ? 'Il te reste une vie' : n > 1 ? 'Tes vies sont intactes' : 'Plus qu\'une vie'}</small></div>` + (prime ? `<p class="grand menthe">Encore debout : +${prime}</p>` : b.fini ? '<p class="note">La manche est finie.</p>' : '<p class="note">Une autre roquette arrive.</p>');
    },

    // ---------------------------------------------------------------- la Bataille : son énergie, et ce que coûte une erreur
    energie(e, moi) { const v = moi.energie || 0; return `<div class="mon-energie ${v <= 25 ? 'basse' : ''}"><div><b>${v}</b><span class="jauge"><i style="width:${v}%"></i></span></div><small>${moi.sauve ? 'Ta dernière chance est passée. ' : ''}Une erreur te coûte ${(e.manche && e.manche.enjeu) || 15}</small></div>`; },
  };
}
