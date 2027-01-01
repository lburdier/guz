# GUZ

Un quiz de salon pour 1 à 8 joueurs. La télé affiche un plateau de jeu télévisé en 3D, chaque téléphone devient un buzzer en scannant un QR code.

![Une partie de GUZ : la télé et le téléphone d'un joueur](docs/gameplay.jpg)

[Voir une partie en vidéo](docs/gameplay.mp4) (77 secondes, filmées sur la version 2.0).

## Télécharger

| À télécharger | Pour l'installer |
|---|---|
| **[Le jeu pour Windows](https://github.com/lburdier/guz/releases/latest/download/GUZ-Windows.zip)** (500 Mo) | Décompresse le fichier, ouvre le dossier `GUZ` et double-clique sur `Lancer-GUZ.bat`. Rien d'autre à installer. |
| **[L'appli Android](https://github.com/lburdier/guz/releases/latest/download/GUZ.apk)** (31 Mo) | Ouvre le fichier sur ton téléphone. C'est la manette, et la collection en 3D à montrer partout. Facultative : on peut jouer avec le navigateur du téléphone. |
| **[L'appli Android TV](https://github.com/lburdier/guz/releases/latest/download/GUZ-TV.apk)** (2,5 Mo, puis 200 Mo au premier lancement) | Le jeu entier dans la télé, sans PC. Voir [Sur une Android TV](#sur-une-android-tv). |

Toutes les versions, avec leurs nouveautés : [versions publiées](https://github.com/lburdier/guz/releases).

Au premier lancement :

- si Windows affiche « Windows a protégé votre ordinateur », choisis **Informations complémentaires**, puis **Exécuter quand même** ;
- quand il demande si Node.js peut utiliser le réseau, accepte pour les réseaux privés, sinon les téléphones ne peuvent pas entrer.

Ensuite, appuie sur `F` pour le plein écran et scanne le QR code. Les téléphones doivent être sur le même wifi que le PC.

Quand une nouvelle version sort, la télé l'annonce : la touche `U` l'installe. Les profils et les collections restent en place.

<details><summary>Sur Mac ou Linux, ou depuis le code</summary>

Il faut [Node.js](https://nodejs.org) 18 ou plus. Le jeu n'a aucune dépendance, donc pas de `npm install`.

```
git clone https://github.com/lburdier/guz
cd guz
npm start
```

</details>

| Touche | Effet |
|---|---|
| `Entrée` | lancer la partie, passer |
| `F` | plein écran |
| `M` / `V` | couper le son / couper les voix |
| `T` | taille des textes |
| `G` | qualité des graphismes (haute, moyenne, basse) |
| `P` | mettre la partie en pause, et la reprendre |
| `Q` / `L` | montrer le QR code et le code / copier le lien d'invitation |
| `+` / `−` | nombre de manches, de 1 à 15 |
| `C` | envoyer l'image et le son sur une autre télé |
| `D` | dans la salle d'attente, faire arriver un gros lot pour voir |
| `U` | installer la nouvelle version, quand il y en a une |
| `Échap` deux fois | arrêter la partie |

## Une partie

Chacun choisit son personnage et se dit prêt. Le premier arrivé lance la partie depuis son téléphone : express (8 minutes), complète (25 minutes) ou marathon (45 minutes), ou à la carte, de 1 à 15 manches, sans les mini-jeux qu'on n'aime pas. L'émission s'ouvre sur l'entrée des candidats, chacun à sa façon : en soucoupe, en scooter ou en limousine rose. Guz présente, et avant chaque nouvelle manche Ève montre à la télé un téléphone qui joue, pour que tout le monde voie le geste. À la fin, chacun repart avec son prix de la soirée. Celui qui choisit le thème fait défiler les affiches sur son téléphone, et la télé montre celle qu'il regarde.

| | |
|---|---|
| ![Blind test](docs/blind-test.jpg) | ![La Roquette](docs/roquette.jpg) |
| ![Les Tomates](docs/tomates.jpg) | ![Ça va péter](docs/ballon.jpg) |

| Manche | Principe |
|---|---|
| Le Chrono | Tout le monde répond. Plus on est rapide, plus on marque. |
| La Roquette | Bonne réponse : on la renvoie sur qui on veut. Elle finit par exploser sur quelqu'un, et chacun n'a que deux vies. |
| Les Tomates | Le premier qui buzze répond, puis choisit sa cible. |
| Vrai ou Faux | Huit affirmations à la suite. |
| L'Image mystère | Une image floue devient nette peu à peu. |
| Le Juste Nombre | Le plus proche gagne. |
| Ça va péter | On gonfle son ballon en tapotant le téléphone. Le plus gros gagne, sauf s'il éclate. |
| L'Écho | Des couleurs s'allument sur le mur, on refait la suite sur son téléphone. |
| Le Gribouillage | Un joueur dessine au doigt, son dessin apparaît sur le mur, les autres devinent. |
| Qui de nous ? | Un vote sur les joueurs. On marque en votant comme la majorité. |
| Les Enchères | On mise avant de voir la question. |
| Feu vert | Le téléphone devient une pédale. Au vert, on appuie. Trop tôt, on cale. |
| Pile poil | On arrête le chrono au bon moment, sauf qu'il se cache en route. |
| Le Défilé | Des objets traversent le mur, on n'en compte qu'une sorte. |
| Le Vestiaire | Un objet disparaît de l'étagère. Lequel ? |
| Le Derby | Une course de canards : une patte, puis l'autre. |
| Le Baratin | On invente une fausse réponse, puis on cherche la vraie. |
| La Soucoupe | Dehors, on marque. Sous le rayon, on disparaît. |
| La Battle | Les points deviennent de l'énergie, et chacun a une dernière chance. Le dernier debout gagne. |

## Regarder le plateau depuis sa place

L'œil, en haut du téléphone, installe le joueur derrière son pupitre : la salle, les présentateurs, le public et les autres joueurs en 3D, avec les mêmes gestes et les mêmes écrans que la télé, au même moment. On tourne la tête au doigt, ou en bougeant le téléphone avec l'appli.

## Sur une Android TV

**Sans PC.** Avec `GUZ-TV.apk`, le jeu entier tourne dans la télé, et les téléphones se connectent directement à elle. L'appli est toute petite : au premier lancement elle télécharge le jeu (200 Mo), ensuite elle n'a plus besoin d'Internet. Il faut 250 Mo de place sur la télé, ou une clé USB branchée dessus.

1. Sur la télé, installe **Downloader** depuis le Play Store.
2. Tape `github.com/lburdier/guz/releases/latest/download/GUZ-TV.apk`. Avec GUZ ouvert sur un PC de la maison, son adresse suivie de `/tv.apk` suffit (la touche `A` l'affiche).
3. Accepte l'installation, puis ouvre **GUZ TV** et scanne le QR code.

`OK` lance et fait avancer, `▲` `▼` changent le nombre de manches, `Retour` ouvre le menu. Le plateau est une version allégée de celui du PC, et sa finesse s'adapte à la puce de la télé. Si l'image saccade : `Retour`, `Image`, « plus fluide ».

**Avec le PC**, pour la plus belle image, le plus simple reste un câble HDMI. Par le wifi : installe `GUZ.apk` sur la télé, ou ouvre dans son navigateur l'adresse du PC suivie de `/tele`, puis appuie sur `C` sur le PC. L'image passe directement du PC à la télé, et la télécommande lance, passe et met en pause.

## Dans la boîte

- 20 personnages, chacun avec sa voix, ses répliques et un atout qui revient toutes les trois manches. On peut aussi créer le sien sur le téléphone : il est en grand sur son podium, on le tourne et on s'en approche avec les doigts.
- 34 thèmes : culture générale, cinéma, jeux vidéo, mangas, foot, drapeaux, rébus en émojis, code de la route, recettes, actu, Noël, Nouvel An, blind tests…
- 1 410 questions, avec des réponses fausses tirées au hasard à chaque partie, plus 152 questions de plus en plus dures pour la Battle finale, 164 vrai ou faux, 386 images mystère, 100 nombres à deviner, 191 mots à dessiner, 134 votes et 98 questions improbables pour Le Baratin. Le jeu retient celles qu'il a déjà posées, d'une soirée à l'autre.
- 2 767 phrases dites par Guz, Ève et les personnages.
- 12 buzzers et 16 danses.
- Un décor qui change avec le thème et la saison, et un compte à rebours le 31 décembre.

![Le téléphone d'un joueur pendant la partie](docs/telephone.jpg)

## La collection

Le gagnant de chaque partie choisit une boîte sur trois : un objet en 3D parmi 62, du cactus de compagnie à la couronne légendaire. L'appli Android les garde tous et les montre sans le PC. Les objets qui restent à gagner apparaissent en silhouette.

Parfois, la boîte est vide. L'alarme sonne et l'un des 60 gros lots arrive tout seul sur le plateau : une monoplace sort du tunnel et dérape, un avion de ligne fait le tour de la salle, une cuisine équipée se monte pièce par pièce, un yacht surfe sur une vague. C'est rare, mais la chance monte à chaque partie qui n'en a pas donné.

![Six gros lots sur le plateau : un camion de pompiers, un avion de ligne, un bus londonien, une montgolfière, un canard géant, un jacuzzi](docs/gros-lots.jpg)

![L'appli : un avion de ligne et une couronne sur leur socle, puis l'album des objets](docs/appli.jpg)

Sur iPhone, la collection s'ouvre dans Safari depuis « Ma collection », pendant une partie. « Sur l'écran d'accueil » en fait une icône.

## Ajouter ses chansons et ses questions

Un thème est un dossier dans `themes/`.

- **Des chansons** : dépose des fichiers `Artiste - Titre.mp3` dans le dossier. Chaque fichier devient une question, et le jeu n'en joue que 20 secondes.
- **Des questions** : ajoute-les dans le `theme.json` du dossier.

```json
{
  "nom": "Mon thème",
  "emoji": "🎲",
  "couleur": "#FF7AC6",
  "questions": [
    { "q": "La question ?", "bonne": "La bonne réponse", "fausses": ["Fausse 1", "Fausse 2", "Fausse 3"] }
  ]
}
```

Les thèmes GTA 6, Jul, Rap français, Années 80, Hits des années 2000 et Tubes de soirée lisent en direct les extraits de 30 secondes proposés par Deezer : il faut Internet, et rien n'est enregistré. C'est prévu pour jouer en privé, entre proches. Tout le reste marche hors ligne.

Le mode d'emploi complet est dans [LISEZ-MOI.txt](LISEZ-MOI.txt).

## Publier une nouvelle version

1. Envoie les changements sur `main`.
2. Onglet **Actions**, **Publier une version**, **Run workflow** : donne un numéro plus grand que le précédent, comme `2.2.0`.

GitHub fait jouer des parties entières à des robots, fabrique `GUZ-Windows.zip`, y joint les deux applis, et publie la version. Tous les jeux déjà installés la proposent à leur prochain lancement. Pousser une étiquette `v2.2.0` fait la même chose.

## Le code

```
server.js         le serveur : règles, scores, manches, atouts
lib/              thèmes, extraits audio, voix, profils, mises à jour
public/tv/        l'écran de la télé (three.js)
public/m/         le téléphone
public/commun/    personnages, voix, réglages partagés
manches/, themes/ les questions
appli-android/    l'appli du téléphone : la page de la collection et le code Android
appli-tele/       l'appli Android TV : le même jeu, avec un petit serveur web à la place du PC
outils/           la fabrication d'une version
tests/            des robots qui jouent des parties entières
```

`npm test` fait jouer neuf parties complètes à des robots et signale la moindre anomalie. Les profils et les parties jouées sont enregistrés dans `donnees/`, qui n'est jamais envoyé sur GitHub.

L'appli du téléphone se reconstruit avec `appli-android/construire.sh`, celle de la télé avec `appli-tele/construire.sh` (outils Android d'Ubuntu). La seconde se fabrique en deux parties : l'APK, rangé avec le jeu, et les données qu'elle télécharge, envoyées dans la branche `tele-contenu`. Chaque fichier de données porte son empreinte dans son nom : on ajoute les nouveaux sans retirer ceux des versions encore installées. Sa clé de signature n'est pas dans le dépôt : une appli signée avec une autre clé ne peut pas remplacer celle qui est déjà installée.

## Crédits

- Moteur 3D : [three.js](https://threejs.org) (MIT). QR code : qrcode-generator (MIT).
- Corps des personnages : MakeHuman (CC0). Animations : Mesh2Motion (CC0) et [CMU Motion Capture Database](http://mocap.cs.cmu.edu), créée avec le financement NSF EIA-0196217.
- Voix et bruitages : ElevenLabs.
- Instruments des musiques : FluidR3 GM (MIT).
- Drapeaux : [flag-icons](https://github.com/lipis/flag-icons) (MIT). Émojis : [Noto Emoji](https://github.com/googlefonts/noto-emoji) (Apache 2.0).
- Polices : Bagel Fat One et Inter (SIL Open Font).
- Node.js accompagne la version Windows, avec sa licence.
- Récompenses et gros lots : modèles 3D publiés sur Sketchfab et ailleurs, sous licence CC BY 4.0 ou CC0, chaque auteur est nommé dans [CREDITS.txt](public/tresors/CREDITS.txt).
- Photos : 370 images de Wikimedia Commons, sous licence libre ou dans le domaine public, chaque auteur est nommé dans [credits.html](public/credits.html).
- Décor, autres images et musiques : créés pour GUZ.
