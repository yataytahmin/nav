import { hazirla } from './pafta_hesap.js';
onmessage = async ({ data: { no, metin } }) => { try { await hazirla(metin, (v) => postMessage({ no, v }, (v.k ?? []).filter((b) => b instanceof ImageBitmap))); } catch (e) { postMessage({ no, hata: String(e.message) }); } };
