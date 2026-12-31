/* Gömülü verinin çözülmesi: hem 3D arazi hem 2D haritanın arka plandaki işçisi kullanır, three.js'e bağlı değildir. */
export const bayt = (s) => { const a = atob(s), o = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a.charCodeAt(i); return o; };
export const coz = async (s) => new Int16Array(await new Response(new Blob([bayt(s)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
/* Catmull-Rom örnekleme: 31 m aralıklı yükseklikler basamaksız görünsün */
export const orn = (d, n, boy, e, k) => {
  const X = Math.min(n - 1.001, Math.max(0, (e + boy / 2) / boy * (n - 1))), Y = Math.min(n - 1.001, Math.max(0, (boy / 2 - k) / boy * (n - 1))), i = X | 0, j = Y | 0, s = X - i, t = Y - j, w = (u) => [((-.5 * u + 1) * u - .5) * u, (1.5 * u - 2.5) * u * u + 1, ((-1.5 * u + 2) * u + .5) * u, (.5 * u - .5) * u * u], a = w(s), b = w(t), q = (z) => z < 0 ? 0 : z >= n ? n - 1 : z; let o = 0;
  for (let y = 0; y < 4; y++) { const r = q(j + y - 1) * n; o += b[y] * (a[0] * d[r + q(i - 1)] + a[1] * d[r + i] + a[2] * d[r + q(i + 1)] + a[3] * d[r + q(i + 2)]); } return o / 10; };
