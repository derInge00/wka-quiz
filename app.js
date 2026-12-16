{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LETTERS = 'ABCD';
const KINDS = ['Konzept','Formel','Umstellen','Diagramm','Rechnung'];
const PARTS = {SM:'Strömungs\u00admaschinen', KM:'Kolben\u00admaschinen'};

// ---------- Speicher ----------
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
let prog = load('wka.prog', {});            // id -> {b: Box 0..4, r, w, t}
let filt = load('wka.filter', {parts:['SM','KM'], kinds:[...KINDS]});
let Q = [], recent = [], cur = null;

// ---------- deterministisches Mischen (gleich wie im Push-Skript) ----------
function hash(s){let h=1779033703^s.length;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),3432918353);h=h<<13|h>>>19}return h>>>0}
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function shuffled(n, r){const a=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

// ---------- Ansicht ----------
function show(v){
  for (const s of ['home','quiz','stats','push']) $('#v-'+s).classList.toggle('hidden', s!==v);
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.v===v || (v==='quiz'&&b.dataset.v==='home') ? 'page':'false'));
  if (v==='home') renderHome();
  if (v==='stats') renderStats();
  if (v==='push') renderPush();
  window.scrollTo(0,0);
}

function pool(){ return Q.filter(q => filt.parts.includes(q.t) && filt.kinds.includes(q.k)); }

function renderHome(){
  $('#hero').innerHTML = Object.entries(PARTS).map(([t,name]) => {
    const qs = Q.filter(q=>q.t===t), seen = qs.filter(q=>prog[q.id]), good = qs.filter(q=>(prog[q.id]?.b||0)>=2);
    const pct = qs.length ? Math.round(100*good.length/qs.length) : 0;
    return `<div class="tile ${t.toLowerCase()}"><div><b>${pct}%</b><div>${name}</div></div><div><div class="bar"><i style="width:${pct}%"></i></div><small>${seen.length}/${qs.length} gesehen</small></div></div>`;
  }).join('');
  $('#f-part').innerHTML = Object.entries(PARTS).map(([t,n]) => `<button class="chip" data-p="${t}" aria-pressed="${filt.parts.includes(t)}">${n}</button>`).join('');
  $('#f-kind').innerHTML = KINDS.map(k => `<button class="chip" data-k="${k}" aria-pressed="${filt.kinds.includes(k)}">${k==='Umstellen'?'Formel umstellen':k==='Rechnung'?'Mini-Rechnung':k}</button>`).join('');
  $('#pool').textContent = pool().length + ' Fragen in der Auswahl';
}

function pick(){
  const p = pool(); if (!p.length) return null;
  const cand = p.filter(q => !recent.includes(q.id));
  const list = cand.length ? cand : p;
  const w = list.map(q => { const s = prog[q.id]; return s ? (5 - s.b) ** 2 : 12; });
  let x = Math.random() * w.reduce((a,b)=>a+b,0);
  for (let i=0;i<list.length;i++){ x -= w[i]; if (x<=0) return list[i]; }
  return list[list.length-1];
}

function ask(q, order){
  cur = {q, order: order || (q.o ? shuffled(q.o.length, Math.random) : null), done:false};
  recent = [q.id, ...recent].slice(0, 8);
  $('#qhead').innerHTML = `<span class="tag ${q.t}">${PARTS[q.t]}</span><span class="tag k">${q.k==='Umstellen'?'Formel umstellen':q.k}</span>`;
  $('#qtext').textContent = q.q;
  $('#fb').innerHTML = '';
  $('#next').classList.add('hidden');
  if (q.n) {
    $('#qbody').innerHTML = `<form class="num" id="nf"><input id="nv" inputmode="decimal" autocomplete="off" placeholder="Ergebnis" aria-label="Ergebnis"><span>${esc(q.n.u)}</span></form><button class="primary" style="margin-top:10px" id="nsub">Prüfen</button>`;
    const go = e => { e.preventDefault(); checkNum(); };
    $('#nf').addEventListener('submit', go); $('#nsub').addEventListener('click', go);
  } else {
    $('#qbody').innerHTML = `<div class="opts">${cur.order.map((oi,i)=>`<button class="opt" data-i="${oi}"><span>${LETTERS[i]}</span><span>${esc(q.o[oi])}</span></button>`).join('')}</div>`;
    $('#qbody').querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => checkOpt(+b.dataset.i)));
  }
  show('quiz');
}

function grade(ok){
  const s = prog[cur.q.id] || {b:0,r:0,w:0};
  if (ok){ s.b = Math.min(4, s.b+1); s.r++; } else { s.b = 0; s.w++; }
  s.t = Date.now(); prog[cur.q.id] = s; save('wka.prog', prog);
  cur.done = true;
  const q = cur.q;
  let right = q.n ? `${String(q.n.v).replace('.',',')} ${q.n.u}` : q.o[q.a];
  $('#fb').innerHTML = `<div class="fb ${ok?'':'bad'}"><strong>${ok?'Richtig':'Nicht ganz'}</strong>${ok?'':`<p>Richtig ist: <b>${esc(right)}</b></p>`}<p>${esc(q.e)}</p></div>`;
  $('#next').classList.remove('hidden');
  $('#next').focus({preventScroll:true});
}
function checkOpt(i){
  if (cur.done) return;
  $('#qbody').querySelectorAll('.opt').forEach(b => { const j=+b.dataset.i; if (j===cur.q.a) b.classList.add('ok'); else if (j===i) b.classList.add('bad'); });
  grade(i===cur.q.a);
}
function checkNum(){
  if (cur.done) return;
  const raw = $('#nv').value.trim().replace(/\s/g,'').replace(',', '.');
  const x = parseFloat(raw); if (!isFinite(x)) { $('#nv').focus(); return; }
  const v = cur.q.n.v, tol = Math.max(cur.q.n.tol, 0.005);
  grade(Math.abs(x - v) <= Math.abs(v) * tol + 1e-9);
}

function renderStats(){
  const seen = Q.filter(q => prog[q.id]);
  const r = seen.reduce((a,q)=>a+prog[q.id].r,0), w = seen.reduce((a,q)=>a+prog[q.id].w,0);
  $('#st-sum').textContent = seen.length ? `${seen.length} von ${Q.length} Fragen gesehen, ${r} richtig und ${w} falsch beantwortet.` : 'Noch keine Fragen beantwortet.';
  const bad = seen.filter(q=>prog[q.id].w>0).sort((a,b)=>prog[b.id].w-prog[a.id].w || prog[a.id].b-prog[b.id].b).slice(0,10);
  $('#st-bad').innerHTML = bad.length ? bad.map(q=>`<button class="li" data-id="${q.id}"><span>${esc(q.q)}</span><b>${prog[q.id].w}×</b></button>`).join('') : '<p class="mute">Noch nichts falsch. Gut so.</p>';
  $('#st-bad').querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => ask(Q.find(q=>q.id===b.dataset.id))));
  $('#st-kind').innerHTML = KINDS.map(k => { const qs=Q.filter(q=>q.k===k), g=qs.filter(q=>(prog[q.id]?.b||0)>=2).length; return `<div class="li"><span>${k==='Umstellen'?'Formel umstellen':k}</span><b>${g}/${qs.length} sicher</b></div>`; }).join('');
}

// ---------- Push ----------
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/') + '==='.slice((s.length+3)%4)), c=>c.charCodeAt(0));
const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;

function renderPush(){
  $('#s1').classList.toggle('done', standalone());
  const cfg = load('wka.push', null);
  $('#code').value = cfg?.sub ? JSON.stringify(cfg) : '';
  $('#s2').classList.toggle('done', !!cfg?.sub);
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    $('#pmsg').textContent = standalone() ? 'Dieses Gerät unterstützt keine Web-Push-Mitteilungen (iOS 16.4 oder neuer nötig).' : 'Mitteilungen gehen auf dem iPhone erst, wenn die App vom Home-Bildschirm aus geöffnet wird (Schritt 1).';
  } else $('#pmsg').textContent = '';
}

async function subscribe(){
  const msg = t => $('#pmsg').textContent = t;
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return renderPush();
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return msg('Mitteilungen wurden nicht erlaubt. Du kannst das in den iPhone-Einstellungen unter Mitteilungen → WKA Quiz ändern.');
    const reg = await navigator.serviceWorker.ready;
    let cfg = load('wka.push', null);
    if (!cfg?.pub) {
      const kp = await crypto.subtle.generateKey({name:'ECDSA', namedCurve:'P-256'}, true, ['sign','verify']);
      const pub = b64u(await crypto.subtle.exportKey('raw', kp.publicKey));
      const priv = (await crypto.subtle.exportKey('jwk', kp.privateKey)).d;
      cfg = {pub, priv};
    }
    let sub = await reg.pushManager.getSubscription();
    if (sub) { const k = sub.options?.applicationServerKey; if (k && b64u(k) !== cfg.pub) { await sub.unsubscribe(); sub = null; } }
    if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey: unb64u(cfg.pub)});
    cfg.sub = sub.toJSON();
    save('wka.push', cfg);
    renderPush();
    msg('Abo erstellt. Jetzt den Code kopieren und bei GitHub als Secret PUSH_CONFIG speichern.');
  } catch (e) { msg('Fehler: ' + (e.message || e)); }
}

async function copyCode(){
  const t = $('#code').value; if (!t) return;
  try { await navigator.clipboard.writeText(t); $('#pmsg').textContent = 'Kopiert. Jetzt „Secret anlegen“ tippen, Name PUSH_CONFIG, Code einfügen, speichern.'; }
  catch { $('#code').select(); $('#pmsg').textContent = 'Code markiert. Bitte manuell kopieren.'; }
}

// ---------- Start ----------
function openFromUrl(){
  const u = new URL(location.href), id = u.searchParams.get('q');
  if (!id) return false;
  const q = Q.find(x => x.id === id); if (!q) return false;
  const o = u.searchParams.get('o');
  const order = q.o && o && o.length === q.o.length ? [...o].map(Number) : null;
  history.replaceState(null, '', location.pathname);
  ask(q, order);
  return true;
}

document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => show(b.dataset.v)));
$('#start').addEventListener('click', () => { const q = pick(); if (q) ask(q); });
$('#next').addEventListener('click', () => { const q = pick(); if (q) ask(q); });
$('#home2').addEventListener('click', () => show('home'));
$('#subscribe').addEventListener('click', subscribe);
$('#copy').addEventListener('click', copyCode);
$('#reset').addEventListener('click', () => { if ($('#reset').dataset.c) { prog = {}; save('wka.prog', prog); delete $('#reset').dataset.c; $('#reset').textContent='Fortschritt zurücksetzen'; renderStats(); } else { $('#reset').dataset.c = 1; $('#reset').textContent = 'Wirklich löschen? Nochmal tippen'; } });
document.addEventListener('click', e => {
  const p = e.target.closest('[data-p]'), k = e.target.closest('[data-k]');
  if (p) { const t=p.dataset.p; filt.parts = filt.parts.includes(t) ? filt.parts.filter(x=>x!==t) : [...filt.parts,t]; if(!filt.parts.length) filt.parts=[t]; }
  if (k) { const t=k.dataset.k; filt.kinds = filt.kinds.includes(t) ? filt.kinds.filter(x=>x!==t) : [...filt.kinds,t]; if(!filt.kinds.length) filt.kinds=[t]; }
  if (p || k) { save('wka.filter', filt); renderHome(); }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(()=>{});
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.url) { history.replaceState(null,'',e.data.url); openFromUrl(); } });
}

fetch('questions.json').then(r => r.json()).then(d => { Q = d; if (!openFromUrl()) show('home'); })
  .catch(() => { $('#pool').textContent = 'Fragen konnten nicht geladen werden.'; });
}
