importScripts("store.js");
const CACHE = "talteen-1";
const FILES = ["./", "store.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

// Same tidying as in the main Talteen: text only, lines broken by a PDF column joined, split words mended,
// and never a blank line inside a passage, because a blank line separates passages in the hand-over.
const clean=raw=>{
 const L=raw.replace(/\r\n?|[\u2028\u2029\v\f]/g,"\n").replace(/\u00ad\n?/g,"").replace(/[\u200b\ufeff\u0000-\u0008]/g,"").replace(/[ \t\u00a0\u202f]+/g," ").split("\n").map(s=>s.trim()).filter(Boolean);
 if(!L.length)return"";
 const max=Math.max(...L.map(s=>s.length)),wrapped=max>=20&&max<=130;let r=L[0];
 for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],low=/^\p{Ll}/u.test(b);
  if(max<=130&&/\p{L}[-\u2010]$/u.test(a)&&/^\p{L}/u.test(b)){
   if(/^(och|eller|samt|resp|ja|tai|sekä|and|or)\b/u.test(b))r+=" "+b;
   else if(low&&/\p{Ll}[-\u2010]$/u.test(a))r=r.slice(0,-1)+b;else r+=b}
  else if(wrapped&&!/^([•·▪*–—-]|\d+[.)])\s/.test(b)&&(a.length+1+b.split(" ")[0].length>max*.9||(i===1&&low)))r+=" "+b;
  else r+="\n"+b}
 return r};

// Chrome adds a link to the page, and quotation marks, when selected text is shared. Neither belongs to the text.
const bare = s => {
  const cut = s.replace(/\s*https?:\/\/\S+\s*$/, "");
  if (cut === s) return s;
  const m = cut.trim().match(/^["“”]([\s\S]*)["“”]$/);
  return m ? m[1] : cut;
};

const receive = async request => {
  let q = "error";
  try {
    const f = await request.formData();
    const raw = String(f.get("text") || "").trim() || String(f.get("title") || "").trim();
    const t = clean(bare(raw));
    if (!t) q = raw ? "link" : "empty";
    else if (t.length > 200000) q = "long";
    else if ((await allPassages()).some(x => x.t === t)) q = "again";
    else { await putPassage({t}); q = "saved"; }
  } catch (e) { console.error(e); }
  return Response.redirect(new URL("./?r=" + q, self.registration.scope).href, 303);
};

self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("talteen-") && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method === "POST" && u.href === new URL("./share", self.registration.scope).href) return e.respondWith(receive(e.request));
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // Newest version when online, the stored one otherwise.
  e.respondWith(fetch(e.request).catch(async () => (await caches.match(e.request, {ignoreSearch: true})) || Response.error()));
});
