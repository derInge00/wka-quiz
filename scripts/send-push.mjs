// Schickt eine WKA-Frage als Web-Push. Läuft per GitHub Actions (siehe .github/workflows/push.yml).
import fs from 'node:fs';
import webpush from 'web-push';

const cfg = JSON.parse(fs.readFileSync('config.json', 'utf8'));
const Q = JSON.parse(fs.readFileSync('questions.json', 'utf8'));
const force = process.env.FORCE === 'true';

const raw = process.env.PUSH_CONFIG;
if (!raw) { console.log('Secret PUSH_CONFIG fehlt, nichts zu tun.'); process.exit(0); }
const pc = JSON.parse(raw);

// Lokale Uhrzeit in der Zeitzone -> Sende-Slot (von, von+intervall, ..., bis)
const now = new Date();
const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {timeZone: cfg.zeitzone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).formatToParts(now).map(p => [p.type, p.value]));
const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const nowMin = +parts.hour * 60 + +parts.minute, von = toMin(cfg.von), bis = toMin(cfg.bis), iv = cfg.intervall_minuten;
const slotsPerDay = Math.floor((bis - von) / iv) + 1;
const slot = nowMin >= von && nowMin < bis + iv ? Math.min(slotsPerDay - 1, Math.floor((nowMin - von) / iv)) : -1;
if (slot < 0 && !force) { console.log(`${parts.hour}:${parts.minute} liegt außerhalb ${cfg.von}–${cfg.bis}.`); process.exit(0); }

// Gleiche Hilfsfunktionen wie in app.js
function hash(s){let h=1779033703^s.length;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),3432918353);h=h<<13|h>>>19}return h>>>0}
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function shuffled(n, r){const a=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

// Fortlaufender Zähler: alle Fragen kommen einmal dran, bevor sich eine wiederholt
const day = Math.floor(Date.UTC(+parts.year, +parts.month - 1, +parts.day) / 864e5);
const counter = day * slotsPerDay + (slot < 0 ? Math.floor(Math.random() * 1e6) : slot);
const cycle = Math.floor(counter / Q.length);
const perm = shuffled(Q.length, rng(hash('zyklus' + cycle)));
const q = Q[perm[counter % Q.length]];

const teil = q.t === 'SM' ? 'Strömungsmaschinen' : 'Kolbenmaschinen';
let body = q.q, url = `${cfg.app_url}?q=${q.id}`;
if (q.o) {
  const order = shuffled(q.o.length, rng(hash(q.id + counter)));
  body += '\n' + order.map((oi, i) => `${'ABCD'[i]}) ${q.o[oi]}`).join('\n');
  url += `&o=${order.join('')}`;
} else {
  body += `\nErgebnis in ${q.n.u}? Tippen zum Antworten.`;
}

webpush.setVapidDetails('https://github.com/derInge00/wka-quiz', pc.pub, pc.priv);
const payload = JSON.stringify({title: `WKA · ${teil} · ${q.k === 'Umstellen' ? 'Formel umstellen' : q.k}`, body, url});
if (process.env.DRY) { console.log(payload); process.exit(0); }
try {
  const r = await webpush.sendNotification(pc.sub, payload, {TTL: 3600, urgency: 'normal'});
  console.log('Gesendet:', q.id, r.statusCode);
} catch (e) {
  console.error('Senden fehlgeschlagen:', e.statusCode, e.body || e.message);
  if (e.statusCode === 404 || e.statusCode === 410) console.error('Das Abo ist abgelaufen. In der App unter Mitteilungen neu erlauben und PUSH_CONFIG aktualisieren.');
  process.exit(1);
}
