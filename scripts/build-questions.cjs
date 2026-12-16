// Erzeugt questions.json aus src/questions.src.cjs und prüft die Daten.
const fs = require('fs');
const Q = require('../src/questions.src.cjs');
const ids = new Set();
for (const q of Q) {
  if (ids.has(q.id)) throw new Error('Doppelte id ' + q.id);
  ids.add(q.id);
  if (!['SM','KM'].includes(q.t)) throw new Error('Teil fehlt ' + q.id);
  if (!q.n && !(Array.isArray(q.o) && q.o[q.a] !== undefined)) throw new Error('Antwort fehlt ' + q.id);
  if (!q.e) throw new Error('Erklärung fehlt ' + q.id);
}
fs.writeFileSync('questions.json', JSON.stringify(Q));
console.log(Q.length + ' Fragen geschrieben');
