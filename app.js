/* Aula Narrativa · vitrina
   Las obras se leen en vivo desde el archivo del proyecto.
   Los datos que Archive no guarda (curso, sede, semestre, YouTube, Instagram, recorridos) vienen de ajustes.json. */
(() => {
"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const txt = h => { const d = new DOMParser().parseFromString(String(h ?? ""), "text/html"); return (d.body.textContent || "").trim(); };
const arr = v => v == null ? [] : Array.isArray(v) ? v : [v];
const INK = ["#0a7c84","#7a4e2e","#3b4a6b","#8a2f3c","#3d5a3a"];
const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
const SITE = "https://aula-narrativa.github.io/";
let A = {}, W = [], RS = [], soundOn = false;
const slugify = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* ---------- utilidades de Archive ---------- */
const dl = (id, name) => `https://archive.org/download/${encodeURIComponent(id)}/${name.split("/").map(encodeURIComponent).join("/")}`;
const iiif = (id, name, w) => `https://iiif.archive.org/iiif/3/${encodeURIComponent(id + "/" + name)}/full/${w},/0/default.jpg`;
const tile = id => `https://archive.org/services/img/${encodeURIComponent(id)}`;
function licencia(url) {
  const u = String(url || "").toLowerCase();
  const v = (u.match(/\/(\d\.\d)\/?/) || [])[1] || "4.0";
  if (u.includes("by-nc-nd")) return ["CC BY-NC-ND " + v, "Puedes compartir esta obra dando crédito a sus autores, sin uso comercial y sin modificarla.", url];
  if (u.includes("by-nc-sa")) return ["CC BY-NC-SA " + v, "Puedes compartirla y adaptarla dando crédito, sin uso comercial, y debes publicar lo que hagas con esta misma licencia.", url];
  if (u.includes("by-nc")) return ["CC BY-NC " + v, "Puedes compartirla y adaptarla dando crédito, sin uso comercial.", url];
  if (u.includes("by-sa")) return ["CC BY-SA " + v, "Puedes compartirla y adaptarla dando crédito, con esta misma licencia.", url];
  if (u.includes("by-nd")) return ["CC BY-ND " + v, "Puedes compartirla dando crédito, sin modificarla.", url];
  if (u.includes("/by/")) return ["CC BY " + v, "Puedes compartirla y adaptarla dando crédito a sus autores.", url];
  if (u.includes("publicdomain") || u.includes("zero")) return ["Dominio público", "Puedes usarla libremente.", url];
  return ["Licencia de los autores", "Consulta a sus autores las condiciones de uso.", url];
}
async function pool(items, n, fn) { let i = 0; await Promise.all(Array.from({length: n}, async () => { while (i < items.length) { const k = i++; try { await fn(items[k]); } catch (e) {} } })); }

function csv(text) {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i+1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i+1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
// Firma: todas las personas que comparten el rol de la primera línea de créditos ("Nombre – rol").
function firma(cred) {
  const ls = String(cred || "").split("\n").map(x => x.trim()).filter(Boolean).map(x => { const m = x.split(/\s+[–-]\s+/); return {n: m[0].trim(), r: (m[1] || "").trim().toLowerCase()}; });
  if (!ls.length) return "";
  const ns = !ls[0].r ? [ls[0].n] : ls.filter(x => x.r === ls[0].r).map(x => x.n);
  return ns.length > 1 ? ns.slice(0, -1).join(", ") + " y " + ns[ns.length - 1] : ns[0];
}
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
function fechaLarga(s) { const m = String(s).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? `${+m[3]} de ${MESES[+m[2]-1]} de ${m[1]}` : String(s || ""); }
// Formato de imagen de un video con franjas negras propias (p. ej. "2.39", "2,39:1" o "21:9").
const parseAr = s => { const m = String(s || "").replace(",", ".").match(/^\s*(\d+(?:\.\d+)?)\s*(?::\s*(\d+(?:\.\d+)?))?/); return m ? +m[1] / (+m[2] || 1) : 0; };
const ytId = s => { s = String(s || "").trim(); const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/); return m ? m[1] : /^[\w-]{11}$/.test(s) ? s : ""; };
async function catalogo() {
  if (!A.catalogo) return {};
  try {
    const rows = csv(await (await fetch(A.catalogo, {cache: "no-store"})).text());
    const h = rows.shift().map(x => x.trim().toLowerCase());
    const col = re => h.findIndex(x => re.test(x));
    const c = {id: col(/id internet archive/), titulo: col(/^t[ií]tulo/), sin: col(/sinopsis/), lic: col(/licencia/), tipo: col(/^tipo/), curso: col(/asignatura|curso/), sede: col(/^sede/), sem: col(/semestre/), lugar: col(/lugar/), fecha: col(/fecha/),
               cred: col(/autores/), yt: col(/youtube/), ig: col(/instagram/), dest: col(/destacada/), rec: col(/recorrido/), vis: col(/^visible/), formato: col(/formato/), ord: col(/orden en recorrido/), pres: col(/presentaci[oó]n del recorrido/)};
    const g = (r, k) => c[k] > -1 ? String(r[c[k]] || "").trim() : "";
    const O = {}, dest = [], rec = {}, solo = [], ocultas = [], pres = {};
    rows.forEach((r, fila) => {
      let id = g(r, "id").replace(/^https?:\/\/archive\.org\/details\//, "").replace(/\/.*$/, "");
      if (!id && ytId(g(r, "yt"))) { id = "yt-" + ytId(g(r, "yt")); solo.push(id); }
      if (!id) return;
      if (/^no/i.test(g(r, "vis"))) { ocultas.push(id); const k = solo.indexOf(id); if (k > -1) solo.splice(k, 1); return; }
      const tipo = g(r, "tipo");
      O[id] = {curso: g(r, "curso"), sede: g(r, "sede"), semestre: g(r, "sem"), lugar: g(r, "lugar"), fecha: fechaLarga(g(r, "fecha")),
               titulo: g(r, "titulo"), sinopsis: g(r, "sin"), licencia: g(r, "lic"), fechaISO: g(r, "fecha"),
               creditos: g(r, "cred"), youtube: ytId(g(r, "yt")), instagram: g(r, "ig"), formato: g(r, "formato"),
               tipo: /p[oó]dcast|sonora/i.test(tipo) ? "Pódcast" : /video/i.test(tipo) ? "Video" : /fotograf/i.test(tipo) ? "Fotografía" : ""};
      if (/^s[ií]/i.test(g(r, "dest"))) dest.push(id);
      const rr = g(r, "rec");
      if (rr) { (rec[rr] = rec[rr] || []).push({id, ord: parseFloat(g(r, "ord")), fila}); if (!pres[rr] && g(r, "pres")) pres[rr] = g(r, "pres"); }
    });
    return {ok: true, O, ocultas, dest, solo: solo.reverse(), rec: Object.entries(rec).map(([titulo, xs]) => ({titulo, descripcion: pres[titulo] || "",
      obras: xs.sort((a, b) => (isNaN(a.ord) ? 1e9 : a.ord) - (isNaN(b.ord) ? 1e9 : b.ord) || a.fila - b.fila).map(x => x.id)}))};
  } catch (e) { return {}; }
}

async function cargar() {
  try { A = await (await fetch("ajustes.json", {cache: "no-store"})).json(); } catch (e) { A = {}; }
  // Portada fija mientras llegan las obras, para que la entrada no se vea en negro.
  if (A.portada) $("hero").insertAdjacentHTML("afterbegin", `<div class="sl on poster"><img src="${esc(A.portada)}" alt="" fetchpriority="high" onerror="this.parentNode.remove()"></div>`);
  const q = `uploader:(${A.cuentaArchive}) AND subject:(${A.etiqueta})`;
  const fl = ["identifier","title","creator","description","date","mediatype","licenseurl","subject","publicdate"].map(f => "fl[]=" + f).join("&");
  const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&${fl}&sort[]=publicdate+desc&rows=500&output=json`;
  let docs;
  try { docs = (await (await fetch(url)).json()).response.docs; }
  catch (e) { estado("No pudimos cargar las obras. Intenta de nuevo en unos minutos."); return; }
  const C = await catalogo();
  const O = {...(A.obras || {})};
  Object.entries(C.O || {}).forEach(([id, o]) => { O[id] = {...(O[id] || {}), ...Object.fromEntries(Object.entries(o).filter(([, v]) => v))}; });
  if (C.dest && C.dest.length) A.destacadas = [...C.dest, ...arr(A.destacadas)];
  if (C.rec && C.rec.length) A.recorridos = [...arr(A.recorridos), ...C.rec];
  const partes = new Set(Object.values(O).flatMap(o => arr(o.partes)));
  // Si hay catálogo, solo se muestran las obras registradas en él (evita duplicados o pruebas sueltas en Archive).
  arr(C.ocultas).forEach(id => delete O[id]);
  if (C.ok) docs = docs.filter(d => d.identifier in O);
  const all = docs.map(d => obraDe(d, O[d.identifier] || {}));
  arr(C.solo).forEach(id => { const o = O[id]; all.push(obraDe({identifier: id, title: o.titulo, creator: firma(o.creditos),
    description: o.sinopsis, date: o.fechaISO, mediatype: "movies", licenseurl: o.licencia}, o)); });
  const byId = Object.fromEntries(all.map(w => [w.id, w]));
  all.forEach(w => { w.parts = arr((O[w.id] || {}).partes).map(p => byId[p]).filter(Boolean); });
  W = all.filter(w => !partes.has(w.id));
  await pool(all, 6, meta);
  iniciar();
}
function obraDe(d, o) {
  const tipo = o.tipo || ({image: "Fotografía", audio: "Pódcast", movies: "Video"}[d.mediatype]) || "Otro";
  const year = String(d.date || d.publicdate || "").slice(0, 4);
  return {
    id: d.identifier, title: txt(d.title) || d.identifier, author: arr(d.creator).map(txt).join(", "), desc: txt(arr(d.description).join(" ")),
    type: tipo, course: o.curso || "", sede: o.sede || "", sem: o.semestre || year, role: o.rol || "", place: o.lugar || "",
    date: o.fecha || "", lic: licencia(d.licenseurl), tags: arr(d.subject).flatMap(s => String(s).split(/[;,]/)).map(s => s.trim()).filter(s => s && s.toLowerCase() !== String(A.etiqueta).toLowerCase()),
    yt: ytId(o.youtube), ar: parseAr(o.formato), ig: o.instagram || "", cred: o.creditos || "", hue: [...d.identifier].reduce((a, c) => a + c.charCodeAt(0), 0) % 5,
    ia: d.identifier.startsWith("yt-") ? "" : "https://archive.org/details/" + d.identifier, photos: [], audio: "", video: "", dur: ""
  };
}
async function meta(w) {
  if (!w.ia) return;
  const m = await (await fetch("https://archive.org/metadata/" + encodeURIComponent(w.id))).json();
  const fs = (m.files || []).filter(f => !/^__ia_|_thumb\.|\.torrent$|_meta\.|_files\./.test(f.name));
  const orig = fs.filter(f => f.source === "original");
  w.photos = orig.filter(f => /\.(jpe?g|png|webp)$/i.test(f.name)).map(f => f.name).sort((a, b) => a.localeCompare(b, "es", {numeric: true}));
  const mp3 = fs.find(f => /mp3/i.test(f.format || "") && f.source !== "original") || fs.find(f => /\.mp3$/i.test(f.name)) || orig.find(f => /\.(wav|m4a|ogg|flac)$/i.test(f.name));
  if (mp3) { w.audio = dl(w.id, mp3.name); if (mp3.length) w.dur = fmt(+mp3.length); }
  const mp4 = fs.find(f => /\.HD\.mp4$/i.test(f.name)) || fs.find(f => /\.mp4$/i.test(f.name));
  if (mp4) { w.video = dl(w.id, mp4.name); if (mp4.length && !w.dur) w.dur = fmt(+mp4.length); }
  if (w.type === "Fotografía" && !w.photos.length) w.photos = fs.filter(f => /\.(jpe?g|png)$/i.test(f.name)).map(f => f.name);
}
const fmt = t => isFinite(t) ? Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0") : "";
function estado(msg) { ["recent", "all"].forEach(i => $(i).innerHTML = `<div class="empty">${esc(msg)}</div>`); $("heroNow").textContent = ""; }

/* ---------- imágenes ---------- */
let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function art(w, ar) {
  seed = [...String(w.id)].reduce((a, c) => a + c.charCodeAt(0), 7); const c = INK[w.hue % 5], [X, Y] = ar || [100, 100]; let s = "";
  if (w.type === "Video") { s = `<circle cx="${X*.68}" cy="${Y*.32}" r="${Y*.14}" fill="${c}"/>`; for (let i = 0; i < 6; i++) { const y = Y*.5 + i*Y*.09; s += `<path d="M-20 ${y} Q${X*.25} ${y-6-rnd()*8} ${X*.5} ${y} T${X+20} ${y} V${Y+5} H-20Z" fill="${c}" opacity="${.16+i*.13}"/>`; } }
  else { const n = 34; for (let i = 0; i < n; i++) { const h = (8 + rnd()*62*Math.sin((i+.5)/n*Math.PI)) * Y/100; s += `<rect class="bar" style="animation-delay:${-rnd()}s" x="${(10+i*80/n)*X/100}" y="${Y/2-h/2}" width="${80/n*.55*X/100}" height="${h}" rx="1" fill="${c}"/>`; } }
  return `<svg viewBox="0 0 ${X} ${Y}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="${X}" height="${Y}" fill="color-mix(in srgb,${c} 12%,#fff)"/>${s}</svg>`;
}
const img = (src, alt, fb) => `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" ${fb ? `onerror="this.onerror=null;this.src='${esc(fb)}'"` : ""}>`;
function thumb(w, big) {
  const W2 = big ? 1600 : 700;
  if (w.photos.length) return img(iiif(w.id, w.photos[0], W2), w.title, dl(w.id, w.photos[0]));
  if (w.type === "Transmedia" && w.parts.length) return thumb(w.parts[0], big);
  if (w.yt) { const i = img(`https://i.ytimg.com/vi/${encodeURIComponent(w.yt)}/${big ? "maxresdefault" : "hqdefault"}.jpg`, w.title, w.ia ? tile(w.id) : `https://i.ytimg.com/vi/${encodeURIComponent(w.yt)}/hqdefault.jpg`);
    return w.ar ? `<span class="yb" data-ar="${w.ar}">${i}</span>` : i; }
  if (w.type === "Video") return img(tile(w.id), w.title);
  return art(w);
}
// Recorta las franjas negras de las miniaturas de videos con formato declarado.
document.addEventListener("load", e => { const i = e.target, ar = i.tagName === "IMG" && i.parentNode && +i.parentNode.dataset.ar; if (!ar || !i.naturalHeight) return; const f = i.naturalWidth / i.naturalHeight / ar; i.style.scale = f < .98 ? (1 / f).toFixed(3) : ""; }, true);
const ratio = w => w.photos.length ? "" : w.type === "Video" || w.yt ? "aspect-ratio:16/9" : w.type === "Pódcast" || w.type === "Audio" ? "aspect-ratio:1/1" : "aspect-ratio:4/5";
const sounds = w => !!w.audio;
const card = w => `<a class="card" href="#obra-${esc(w.id)}" data-id="${esc(w.id)}"><div class="th" style="${ratio(w)}">${thumb(w)}<span class="tag">${esc(w.type)}</span>${sounds(w) ? '<span class="hint">♪ Adelanto</span>' : ""}</div><h3>${esc(w.title)}</h3><p>${esc(w.author)}${w.sem ? " · " + esc(w.sem) : ""}</p></a>`;

/* ---------- sonido ---------- */
const aud = new Audio(); aud.preload = "none";
const prev = new Audio(); prev.preload = "none"; let prevT = 0;
function setSound(v) { soundOn = !!v; $("snd").setAttribute("aria-pressed", soundOn); $("sndT").textContent = soundOn ? "Sonido activado" : "Sonido apagado"; $("snd").setAttribute("aria-label", $("sndT").textContent); try { localStorage.setItem("an-snd", soundOn ? "1" : "0"); } catch (e) {} if (!soundOn) stopPrev(); }
function stopPrev() { clearTimeout(prevT); prev.pause(); }
document.addEventListener("pointerover", e => {
  const c = e.target.closest(".card"); if (!c || c.classList.contains("live")) return;
  document.querySelectorAll(".card.live").forEach(x => x.classList.remove("live")); c.classList.add("live");
  const w = W.find(x => x.id === c.dataset.id); stopPrev();
  if (soundOn && w && w.audio && aud.paused) { prev.src = w.audio; prev.volume = .35; prev.currentTime = 0; prev.play().catch(() => {}); prevT = setTimeout(stopPrev, 7000); }
});
document.addEventListener("pointerout", e => { const c = e.target.closest(".card"); if (c && !c.contains(e.relatedTarget)) { c.classList.remove("live"); stopPrev(); } });

/* ---------- reproductor continuo ---------- */
let P = null;
function play(w, owner) {
  stopPrev();
  if (P && P.w === w) { aud.paused ? aud.play() : aud.pause(); return; }
  P = {w, owner}; aud.src = w.audio; aud.play().catch(() => {});
  $("mTitle").textContent = w.title; $("mTitle").href = "#obra-" + (owner || w).id;
  $("mSub").textContent = (owner ? owner.title + " · " : "") + (w.author || (owner && owner.author) || "");
  $("mini").classList.add("on"); document.body.classList.add("playing");
}
aud.addEventListener("timeupdate", () => { if (!P) return; $("mBar").style.width = (aud.duration ? aud.currentTime / aud.duration * 100 : 0) + "%"; $("mTime").textContent = fmt(aud.currentTime); });
["play", "pause", "ended"].forEach(ev => aud.addEventListener(ev, sync));
function sync() { const on = P && !aud.paused; $("mPlay").textContent = on ? "❚❚" : "▶"; $("mPlay").setAttribute("aria-label", on ? "Pausar" : "Reproducir"); const b = $("bigPlay"); if (b) b.textContent = P && b.dataset.id === P.w.id && on ? "❚❚" : "▶"; }
$("mPlay").onclick = () => { if (P) aud.paused ? aud.play() : aud.pause(); };
$("mX").onclick = () => { aud.pause(); P = null; $("mini").classList.remove("on"); document.body.classList.remove("playing"); sync(); };

/* ---------- inicio ---------- */
function iniciar() {
  const dest = arr(A.destacadas).map(id => W.find(w => w.id === id)).filter(Boolean);
  const SL = (dest.length ? dest : W.filter(w => w.photos.length || w.yt).slice(0, 5));
  if (!W.length) { estado("Muy pronto, las primeras obras de Aula Narrativa."); $("hero").classList.add("solo"); }
  if (SL.length) {
    const html = SL.map((w, i) => `<div class="sl${i ? "" : " on"}">${i ? thumb(w, true) : thumb(w, true).replace('loading="lazy"', 'loading="eager"')}</div>`).join("");
    const poster = $("hero").querySelector(".poster");
    if (poster) { poster.insertAdjacentHTML("afterend", html); const f = $("hero").querySelector(".sl:not(.poster) img"), done = () => setTimeout(() => poster.remove(), 200);
      if (!f || f.complete) done(); else { f.addEventListener("load", done, {once: true}); f.addEventListener("error", done, {once: true}); } }
    else $("hero").insertAdjacentHTML("afterbegin", html);
    let hi = 0; const set = () => { const w = SL[hi]; $("heroNow").textContent = `Ahora: ${w.title} · ${w.author}`; $("heroGo").href = "#obra-" + w.id; $("heroGo").textContent = "Entrar a la obra"; }; set();
    if (!reduce && SL.length > 1) setInterval(() => { if (!$("v-inicio").classList.contains("on")) return; const sl = $("hero").querySelectorAll(".sl:not(.poster)"); sl[hi].classList.remove("on"); hi = (hi + 1) % SL.length; sl[hi].classList.add("on"); set(); }, 6000);
  }
  if (W.length) $("recent").innerHTML = W.slice(0, 8).map(card).join("");
  // Nombres de recorrido escritos todo en mayúsculas se muestran como "Monumentos".
  const nombre = t => { t = String(t || "").trim(); return t.length > 3 && t === t.toUpperCase() && t !== t.toLowerCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t; };
  RS = arr(A.recorridos).map(r => ({...r, titulo: nombre(r.titulo), slug: slugify(r.titulo), w: arr(r.obras).map(id => W.find(w => w.id === id)).filter(Boolean)})).filter(r => r.w.length);
  const corto = t => { t = String(t || ""); return t.length > 140 ? t.slice(0, 137).replace(/\s+\S*$/, "") + "…" : t; };
  if (RS.length) $("routes").innerHTML = RS.map(r => `<a class="route" href="#recorrido-${esc(r.slug)}"><div class="mini">${r.w.slice(0, 4).map(w => thumb(w)).join("")}</div><div><h3>${esc(r.titulo)}</h3>${r.descripcion ? `<p>${esc(corto(r.descripcion))}</p>` : ""}<span class="cnt2">${r.w.length} ${r.w.length === 1 ? "obra" : "obras"} · Entrar al recorrido →</span></div></a>`).join("");
  else $("routes").closest(".band").hidden = true;
  filtros(); route();
}

/* ---------- explorar ---------- */
let fT = "Todas";
function filtros() {
  const types = ["Todas", ...new Set(W.map(w => w.type))];
  $("fType").innerHTML = types.map(t => `<button class="chip" type="button" aria-pressed="${t === fT}" data-t="${esc(t)}">${esc(t)}</button>`).join("");
  const opt = (lab, a) => `<option value="">${lab}</option>` + [...new Set(a.filter(Boolean))].sort().map(v => `<option>${esc(v)}</option>`).join("");
  $("fCourse").innerHTML = opt("Todos los cursos", W.map(w => w.course)); $("fSem").innerHTML = opt("Todos los semestres", W.map(w => w.sem));
  list();
}
function list() {
  const q = $("q").value.trim().toLowerCase(), c = $("fCourse").value, s = $("fSem").value;
  const r = W.filter(w => (fT === "Todas" || w.type === fT) && (!c || w.course === c) && (!s || w.sem === s) && (!q || [w.title, w.author, w.desc, w.place, ...w.tags].join(" ").toLowerCase().includes(q)));
  $("count").textContent = r.length === 1 ? "1 obra" : r.length + " obras";
  $("all").innerHTML = r.length ? r.map(card).join("") : `<div class="empty">${W.length ? "Ninguna obra coincide con estos filtros." : "Muy pronto, las primeras obras de Aula Narrativa."}</div>`;
}
$("fType").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; fT = b.dataset.t; $("fType").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); list(); });
["q", "fCourse", "fSem"].forEach(i => $(i).addEventListener("input", list));
$("reset").onclick = () => { $("q").value = ""; $("fCourse").value = ""; $("fSem").value = ""; fT = "Todas"; $("fType").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x.dataset.t === "Todas")); list(); };

/* ---------- sala ---------- */
let si = 0, raf = 0, idleT = 0;
const stg = $("stage");
function avg(src) { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => { try { const c = document.createElement("canvas"); c.width = c.height = 8; const x = c.getContext("2d"); x.drawImage(i, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let k = 0; k < d.length; k += 4) { r += d[k]; g += d[k+1]; b += d[k+2]; } stg.style.setProperty("--tint", `rgb(${r/64|0},${g/64|0},${b/64|0})`); } catch (e) {} }; i.src = src; }
function sala(w, owner) {
  cancelAnimationFrame(raf); stg.style.setProperty("--tint", INK[w.hue % 5]);
  let h = `<a class="back ui" href="#explorar">← Explorar</a>`;
  if (w.photos.length) {
    h += w.photos.map((p, i) => `<div class="slide${i ? "" : " on"}">${img(iiif(w.id, p, 1800), `${w.title}, foto ${i+1} de ${w.photos.length}`, dl(w.id, p))}</div>`).join("") +
      (w.photos.length > 1 ? `<span class="cnt ui" id="cnt">1 / ${w.photos.length}</span><button class="sb nav2 l ui" id="pv" type="button" aria-label="Foto anterior">‹</button><button class="sb nav2 r ui" id="nx" type="button" aria-label="Foto siguiente">›</button>` : "");
    avg(iiif(w.id, w.photos[0], 64));
  } else if (w.audio && w.type !== "Video") {
    h += `<div class="acol"><div class="art" style="--ar:1/1;width:min(34vh,320px)">${art(w)}</div><canvas class="viz" id="viz"></canvas><button class="sb big" id="bigPlay" data-id="${esc(w.id)}" type="button" aria-label="Reproducir">▶</button></div>`;
  } else if (w.yt || w.video) {
    h += `<div class="center"><div class="art vid" id="vbox">${w.yt ? img(`https://i.ytimg.com/vi/${encodeURIComponent(w.yt)}/maxresdefault.jpg`, w.title, `https://i.ytimg.com/vi/${encodeURIComponent(w.yt)}/hqdefault.jpg`) : img(tile(w.id), w.title)}<button class="sb big pl" id="vplay" type="button" aria-label="Reproducir">▶</button></div></div>`;
  } else h += `<div class="center"><div class="art" style="--ar:4/5;width:min(52vh,420px)">${thumb(w)}</div></div>`;
  h += `<div class="ov ui"><div><h1>${esc(w.title)}</h1><p>${owner ? esc(owner.title) + " · " : ""}${esc(w.author || (owner && owner.author))} · ${esc(w.type)}${w.dur ? " · " + w.dur : w.photos.length > 1 ? " · " + w.photos.length + " fotografías" : ""}</p></div><div class="sbtns"><button class="sb" id="fs" type="button" aria-label="Pantalla completa">⛶</button></div></div>`;
  stg.innerHTML = h; si = 0; stg.go = null;
  if (w.photos.length > 1) {
    const go = d => { const s = stg.querySelectorAll(".slide"); s[si].classList.remove("on"); si = (si + d + s.length) % s.length; s[si].classList.add("on"); $("cnt").textContent = `${si+1} / ${s.length}`; $("thumbs").querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-pressed", k === si)); };
    $("pv").onclick = () => go(-1); $("nx").onclick = () => go(1); stg.go = go;
    let x0 = null; stg.ontouchstart = e => x0 = e.touches[0].clientX; stg.ontouchend = e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); x0 = null; };
  }
  if ($("bigPlay")) { $("bigPlay").onclick = () => play(w, owner); sync(); viz(w); }
  if ($("vplay")) $("vplay").onclick = () => {
    if (P) aud.pause();
    $("vbox").innerHTML = w.yt ? `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(w.yt)}?autoplay=1&rel=0" title="${esc(w.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>` : `<video src="${esc(w.video)}" controls autoplay playsinline></video>`;
  };
  $("fs").onclick = () => { const p = document.fullscreenElement ? document.exitFullscreen() : stg.requestFullscreen && stg.requestFullscreen(); if (p && p.catch) p.catch(() => {}); };
}
function viz(w) {
  const c = $("viz"); if (!c) return; const x = c.getContext("2d"); seed = 11; const base = Array.from({length: 64}, (_, i) => .15 + rnd() * .7 * Math.abs(Math.sin(i / 7)));
  const f = t => { const W2 = c.clientWidth, H = c.clientHeight; if (c.width !== W2) { c.width = W2; c.height = H; } x.clearRect(0, 0, W2, H);
    const live = P && P.w === w && !aud.paused, pr = P && P.w === w && aud.duration ? aud.currentTime / aud.duration : 0, n = 64, bw = W2 / n;
    for (let i = 0; i < n; i++) { const v = live ? base[i] * (.55 + .45 * Math.abs(Math.sin(t / 180 + i * 1.7))) : base[i] * .4; const hh = Math.max(2, v * H);
      x.fillStyle = i / n < pr ? "#4cc2c7" : "rgba(255,255,255,.25)"; x.fillRect(i * bw + bw * .2, (H - hh) / 2, bw * .6, hh); }
    raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f);
}
function recorrido(slug) {
  const r = RS.find(x => x.slug === slug); if (!r) { location.hash = "#inicio"; return; }
  $("rec").innerHTML = `<div class="rhead"><p class="eyebrow">Recorrido · ${r.w.length} ${r.w.length === 1 ? "obra" : "obras"}</p><h1 style="font-size:clamp(36px,5vw,60px)">${esc(r.titulo)}</h1>
    ${r.descripcion ? `<p class="pres">${esc(r.descripcion).replace(/\n/g, "<br>")}</p>` : ""}<a class="btn main" href="#obra-${esc(r.w[0].id)}">Comenzar el recorrido →</a></div>
    <div class="rlist">${r.w.map((w, i) => `<div class="it"><span class="n">${i + 1}</span>${card(w)}</div>`).join("")}</div>`;
}
function obra(id) {
  const w = W.find(x => x.id === id) || W.flatMap(x => x.parts).find(x => x.id === id); if (!w) { location.hash = "#explorar"; return; }
  const th = $("thumbs"); th.hidden = !(w.photos.length > 1 || w.parts.length);
  if (w.parts.length) {
    const show = k => { sala(w.parts[k], w); th.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", i === k)); };
    th.innerHTML = w.parts.map(p => `<button type="button" aria-label="${esc(p.title)}">${thumb(p)}</button>`).join("");
    th.onclick = e => { const b = e.target.closest("button"); if (b) show([...th.children].indexOf(b)); }; show(0);
  } else {
    th.innerHTML = w.photos.length > 1 ? w.photos.map((p, i) => `<button type="button" aria-pressed="${!i}" aria-label="Foto ${i+1}">${img(iiif(w.id, p, 160), "", dl(w.id, p))}</button>`).join("") : "";
    th.onclick = e => { const b = e.target.closest("button"); if (b && stg.go) stg.go([...th.children].indexOf(b) - si); };
    sala(w);
  }
  const L = w.lic, url = SITE + "#obra-" + w.id, msg = `${w.title} – ${w.author}${w.course ? ", " + w.course : ""}${w.sem ? " " + w.sem : ""}. ${L[0]}`;
  const rt = RS.find(r => r.w.some(x => x.id === id));
  if (rt) { const k = rt.w.findIndex(x => x.id === id), pv = rt.w[k - 1], nx = rt.w[k + 1];
    $("rnav").innerHTML = `<div class="rnav"><div class="rt"><small>Recorrido · ${k + 1} de ${rt.w.length}</small><a href="#recorrido-${esc(rt.slug)}">${esc(rt.titulo)}</a></div>${pv ? `<a class="btn" href="#obra-${esc(pv.id)}">← Anterior</a>` : ""}${nx ? `<a class="btn main" href="#obra-${esc(nx.id)}">Siguiente →</a>` : `<a class="btn" href="#recorrido-${esc(rt.slug)}">Ver todo el recorrido</a>`}</div>`;
  } else $("rnav").innerHTML = "";
  $("info").innerHTML = `<div>${w.role ? `<p class="by">${esc(w.author)} <span class="mute">· ${esc(w.role)}</span></p>` : `<p class="by">${esc(w.author)}</p>`}<p style="margin:0 0 18px;font-size:17px">${esc(w.desc)}</p>
   ${w.parts.length ? `<h2 style="font-size:24px;margin:20px 0 4px">Piezas del proyecto</h2><div class="parts" id="parts">${w.parts.map((p, i) => `<button type="button" class="part" data-k="${i}"><span class="pt">${thumb(p)}</span><span><b>${esc(p.title)}</b><small>${esc(p.type)}${p.dur ? " · " + p.dur : ""}</small></span></button>`).join("")}</div>` : ""}
   <div class="tags">${w.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div></div>
   <div><dl class="meta">${w.cred ? `<dt>Créditos</dt><dd>${w.cred.split(/\n/).map(esc).join("<br>")}</dd>` : ""}<dt>Tipo</dt><dd>${esc(w.type)}${w.dur ? " · " + w.dur : w.photos.length > 1 ? " · " + w.photos.length + " fotografías" : w.parts.length ? " · " + w.parts.length + " piezas" : ""}</dd>${w.course ? `<dt>Curso</dt><dd>${esc(w.course)}</dd>` : ""}${w.sede ? `<dt>Sede</dt><dd>${esc(w.sede)}</dd>` : ""}${w.sem ? `<dt>Semestre</dt><dd>${esc(w.sem)}</dd>` : ""}${w.place ? `<dt>Lugar</dt><dd>${esc(w.place)}</dd>` : ""}${w.date ? `<dt>Fecha</dt><dd>${esc(w.date)}</dd>` : ""}</dl>
   <div class="lic"><b>${esc(L[0])}</b><p>${esc(L[1])}</p></div>
   <a class="btn main" href="${esc(w.ig || A.instagram || "https://www.instagram.com/")}" target="_blank" rel="noopener">Conversemos sobre esta obra en Instagram</a>
   <div class="share"><a class="btn" href="https://wa.me/?text=${encodeURIComponent(msg + " " + url)}" target="_blank" rel="noopener">Compartir en WhatsApp</a><a class="btn" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener">Compartir en Facebook</a><button class="btn" type="button" id="copy">Copiar enlace</button></div>
   <p class="mute" style="font-size:14px;margin:0 0 14px" id="cmsg">Al compartir, el mensaje incluye título, autor, curso y licencia.</p>
   ${w.yt ? `<a class="btn" href="https://www.youtube.com/watch?v=${encodeURIComponent(w.yt)}" target="_blank" rel="noopener">Ver en YouTube</a>` : ""}</div>`;
  if ($("parts")) $("parts").onclick = e => { const b = e.target.closest("button"); if (b) { th.children[+b.dataset.k].click(); scrollTo({top: 0, behavior: "smooth"}); } };
  $("copy").onclick = async () => { try { await navigator.clipboard.writeText(msg + " " + url); $("cmsg").textContent = "Enlace copiado con sus créditos."; } catch (x) { $("cmsg").textContent = url; } };
  $("rel").innerHTML = W.filter(x => x !== w && (x.course === w.course || x.type === w.type)).concat(W.filter(x => x !== w)).filter((x, i, a) => a.indexOf(x) === i).slice(0, 4).map(card).join("");
}
const wake = () => { stg.classList.remove("idle"); clearTimeout(idleT); idleT = setTimeout(() => stg.classList.add("idle"), 2600); };
["pointermove", "pointerdown", "keydown"].forEach(ev => addEventListener(ev, () => { if ($("v-obra").classList.contains("on")) wake(); }));
document.addEventListener("keydown", e => { if (!$("v-obra").classList.contains("on")) return; if (stg.go && e.key === "ArrowRight") stg.go(1); if (stg.go && e.key === "ArrowLeft") stg.go(-1); });

/* ---------- invitación al sonido ---------- */
let pref = null; try { pref = localStorage.getItem("an-snd"); } catch (e) {}
if (pref === "1") setSound(true); else if (pref === null) setTimeout(() => $("ask").classList.add("on"), 1500);
$("askY").onclick = () => { setSound(true); $("ask").classList.remove("on"); };
$("askN").onclick = () => { setSound(false); $("ask").classList.remove("on"); };
$("snd").onclick = () => setSound(!soundOn);

/* ---------- rutas ---------- */
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || "inicio"; let v = h.startsWith("obra-") ? "obra" : h.startsWith("recorrido-") ? "recorrido" : h;
  if (!["inicio", "explorar", "acerca", "obra", "recorrido"].includes(v)) v = "inicio";
  const apply = () => { cancelAnimationFrame(raf); if (v === "obra") { obra(h.slice(5)); wake(); } if (v === "recorrido") recorrido(h.slice(10));
    document.querySelectorAll(".view").forEach(s => s.classList.toggle("on", s.id === "v-" + v));
    document.querySelectorAll(".nav a").forEach(a => a.dataset.v === v ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")); scrollTo(0, 0); };
  stopPrev(); if ((v === "obra" || v === "recorrido") && !W.length) { apply(); return; }
  if (document.startViewTransition && !reduce) document.startViewTransition(apply); else apply();
}
addEventListener("hashchange", route);
document.querySelectorAll(".view").forEach(s => s.classList.toggle("on", s.id === "v-" + (/^(obra|recorrido)-/.test(location.hash.slice(1) || "inicio") ? "inicio" : (location.hash.slice(1) || "inicio"))));
cargar();
})();
