'use strict';
// ce que la télé n'a pas à faire : lancer un programme, écouter l'annonce des applis (l'appli Android s'en charge), décompresser une mise à jour
const rien = () => {}, muet = { on: rien, bind: rien, unref: rien, send: rien, close: rien };
module.exports = { exec: rien, execFile: (a, b, c, f) => f && f(new Error('absent'), ''), createSocket: () => muet, gzip: (b, o, f) => f(new Error('absent')), inflateRawSync: () => { throw new Error('absent'); } };
