// The passages on this phone. Used by both the page and the service worker.
const open_ = () => new Promise((ok, no) => {
  const r = indexedDB.open("talteen", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("p", {keyPath: "id", autoIncrement: true});
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const run = async (mode, work) => {
  const db = await open_();
  try {
    return await new Promise((ok, no) => {
      const t = db.transaction("p", mode), r = work(t.objectStore("p"));
      t.oncomplete = () => ok(r && r.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  } finally { db.close(); }
};
const allPassages = () => run("readonly", s => s.getAll());
const putPassage = x => run("readwrite", s => s.put(x));
const dropPassages = ids => run("readwrite", s => { ids.forEach(i => s.delete(i)); });
