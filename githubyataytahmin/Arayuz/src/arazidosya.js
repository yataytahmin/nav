/* Uçuş yerinin arazi verisi. Tek dosyalık sürümde sayfanın içindedir; site sürümünde yalnız açılan uçuşun yeri indirilir. */
/* global VERI_KOKU -- build.mjs yazar: site sürümünde veri klasörünün adresi, tek dosyada null */
const inen = new Map(), SESSIZ = 12000;
/* yavaş bağlantı beklenir; SESSIZ ms boyunca hiç veri gelmezse indirme bırakılır */
async function cek(yol) {
  const k = new AbortController(); let z; const say = () => { clearTimeout(z); z = setTimeout(() => k.abort(Object.assign(new Error(yol + ': veri gelmiyor'), { takildi: true })), SESSIZ); };
  try { say(); const y = await fetch(yol, { signal: k.signal }); if (!y.ok) throw new Error(yol + ': ' + y.status); const o = y.body.getReader(), c = new TextDecoder(); let s = ''; for (;;) { const { done, value } = await o.read(); if (done) break; s += c.decode(value, { stream: true }); say(); } s += c.decode(); if (!s.trimEnd().endsWith('}')) throw new Error(yol + ': eksik indi'); return s; } finally { clearTimeout(z); }
}
/** tur: 'arazi' ya da 'uzak'. JSON metnini verir; tek dosyada bulunmayan veri için null. İnmezse bir kez daha dener (takılan indirmede denemez), sonra yerin adıyla 'araziyok' olayı yollar. */
export function araziMetni(tur, ad) {
  if (VERI_KOKU === null) return Promise.resolve(document.getElementById(`${tur}-${ad}`)?.textContent ?? null);
  const yol = `${VERI_KOKU}/${tur}/${ad}.json`; let p = inen.get(yol); if (p) return p;
  p = cek(yol).catch((e) => { if (e.takildi) throw e; return new Promise((r) => setTimeout(r, 800)).then(() => cek(yol)); }); inen.set(yol, p);
  p.catch(() => { inen.delete(yol); dispatchEvent(new CustomEvent('araziyok', { detail: ad })); }); return p;
}
