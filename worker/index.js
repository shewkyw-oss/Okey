/* Okey ortak veri tabanı. Maçı herkes ekler; yalnızca şifreyle giren Şevki düzeltir, siler ve eski güne yazar. */
const P = ['Cevat', 'Çetin', 'Haydar', 'Oğuz', 'Ömer', 'Sinan', 'Şevki', 'Yusuf'];
const DK = 60e3, GUN = 864e5;
class Hata extends Error { constructor(kod, mesaj) { super(mesaj); this.kod = kod; } }
const red = (kod, mesaj) => { throw new Hata(kod, mesaj); };
const onalti = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => onalti(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const rasgele = n => onalti(crypto.getRandomValues(new Uint8Array(n)));
const sifreOzet = async (s, tuz) => {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(s), 'PBKDF2', false, ['deriveBits']);
  return onalti(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(tuz), iterations: 10000 }, k, 256));
};
/* sayfadaki eski 4 haneli şifrenin özeti; yalnızca yeni şifre belirlenene kadar geçer */
const ESKI = 2520337317, eskiOzet = s => { let h = 2166136261; for (let i = 0; i < 5000; i++) for (const c of 'okey|' + s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const gunStr = z => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(z);
const puan = (h, t) => 21 - h.reduce((a, x) => a + (x.team === t ? 0 : x.pts), 0);

/* oyuncular ve eller kurala uyuyor mu; uymayan kayıt hiç yazılmaz */
function kadro(g) {
  const { b, r, hits } = g ?? {}, iki = t => Array.isArray(t) && t.length === 2 && t.every(n => P.includes(n));
  if (!iki(b) || !iki(r) || new Set([...b, ...r]).size !== 4) red(400, 'Oyuncular hatalı.');
  if (!Array.isArray(hits) || !hits.length || hits.length > 30 || !hits.every(h => h && P.includes(h.player) && [4, 8, 16].includes(h.pts) && [1, 2].includes(h.team))) red(400, 'Eller hatalı.');
  const eller = hits.map(h => ({ player: h.player, pts: h.pts, team: h.team }));
  const bitti = h => puan(h, 1) < 0 || puan(h, 2) < 0;
  if (!bitti(eller) || bitti(eller.slice(0, -1))) red(400, 'Maç tam bitmemiş ya da fazla el var.');
  /* maçın izi: renk, oturma ve el sırası fark etmez; aynı eşler aynı elleri attıysa iz aynıdır */
  const iz = [b, r].map(t => [...t].sort().join()).sort().join('|') + '|' + eller.map(h => P.indexOf(h.player) + '.' + h.pts).sort().join();
  return { b: JSON.stringify(b), r: JSON.stringify(r), eller: JSON.stringify(eller), iz };
}
const disa = x => { if (x.silindi) return { id: x.id, rev: x.rev, sil: 1 }; const hits = JSON.parse(x.eller); return { id: x.id, rev: x.rev, date: x.tarih, time: x.saat, z: x.zaman, b: JSON.parse(x.b), r: JSON.parse(x.r), hits, bs: puan(hits, 1), rs: puan(hits, 2) }; };

/* çok hızlı deneme engeli: önce yaz, sonra say; aynı anda gelen istekler sınırı aşamaz */
async function sinir(db, tur, ip, sure, kisi, herkes, mesaj) {
  const z = Date.now();
  const [, , a] = await db.batch([
    db.prepare('DELETE FROM deneme WHERE zaman < ?').bind(z - GUN),
    db.prepare('INSERT INTO deneme VALUES (?,?,?)').bind(tur, ip, z),
    db.prepare('SELECT COUNT(*) n, COALESCE(SUM(ip = ?),0) k FROM deneme WHERE tur = ? AND zaman > ?').bind(ip, tur, z - sure)]);
  const { n, k } = a.results[0];
  if (k > kisi || n > herkes) red(429, mesaj);
}
async function yonetici(ist, db) {
  const t = (ist.headers.get('Authorization') || '').replace(/^Bearer /, '');
  return /^[0-9a-f]{64}$/.test(t) && !!(await db.prepare('SELECT 1 FROM oturum WHERE ozet = ?').bind(await sha(t)).first());
}
const govde = async ist => { const s = await ist.text(); if (s.length > 8000) red(413, 'İstek çok büyük.'); try { const g = JSON.parse(s); if (g && typeof g === 'object') return g; } catch { } red(400, 'İstek okunamadı.'); };
const YENIREV = '(SELECT COALESCE(MAX(rev),0)+1 FROM mac)';

async function yol(ist, env) {
  const u = new URL(ist.url), db = env.DB, ip = ist.headers.get('CF-Connecting-IP') || 'yerel', m = ist.method;
  const bul = id => db.prepare('SELECT * FROM mac WHERE id = ?').bind(id).first();

  if (m === 'GET' && u.pathname === '/maclar') {
    const rev = Math.max(0, parseInt(u.searchParams.get('rev')) || 0);
    const { results } = await db.prepare('SELECT * FROM mac WHERE rev > ? ORDER BY rev').bind(rev).all();
    /* bütün liste istenince satırlar çözülmeden birleştirilir, ücretsiz planın işlemci sınırı için */
    const satir = x => x.silindi ? `{"id":"${x.id}","rev":${x.rev},"sil":1}` : `{"id":"${x.id}","rev":${x.rev},"date":"${x.tarih}","time":"${x.saat}","z":${x.zaman},"b":${x.b},"r":${x.r},"hits":${x.eller}}`;
    return `{"rev":${results.at(-1)?.rev ?? rev},"maclar":[${results.map(satir).join()}]}`;
  }
  if (m === 'POST' && u.pathname === '/mac') {
    const g = await govde(ist), k = kadro(g), z = Date.now();
    if (!/^[a-z0-9]{6,40}$/.test(g.id)) red(400, 'Kayıt numarası hatalı.');
    if (!/^20\d\d-\d\d-\d\d$/.test(g.date) || isNaN(Date.parse(g.date)) || new Date(g.date).toISOString().slice(0, 10) !== g.date) red(400, 'Tarih hatalı.');
    if (!/^(\d{1,2}:\d\d)?$/.test(g.time ?? '')) red(400, 'Saat hatalı.');
    const var_ = await bul(g.id); if (var_) return { mac: disa(var_) };
    /* birkaç gün payı, internetsiz girilip sonradan gönderilen maçlar içindir */
    if ((g.date < gunStr(z - 3 * GUN) || g.date > gunStr(z)) && !(await yonetici(ist, db))) red(403, 'Bu güne yalnızca Şevki skor girebilir.');
    await sinir(db, 'mac', ip, 60 * DK, 60, 200, 'Çok fazla kayıt geldi, biraz sonra tekrar dene.');
    const zaman = Number.isSafeInteger(g.z) && g.z > z - 30 * GUN && g.z <= z ? g.z : z, sure = g.yine ? 0 : g.aktar || g.v ? 3650 * GUN : 15 * DK;
    /* aynı gün aynı maç varsa yazılmaz, kişiye sorulur (benzer); yine=1 gelirse yazılır. Kontrol ve yazma tek komuttur */
    await db.prepare('INSERT INTO mac (id,tarih,saat,zaman,b,r,eller,iz,rev,eklendi) SELECT ?1,?2,?3,?4,?5,?6,?7,?8,' + YENIREV + ',?9 WHERE NOT EXISTS (SELECT 1 FROM mac WHERE tarih=?2 AND iz=?8 AND silindi=0 AND ABS(zaman-?4) < ?10) ON CONFLICT(id) DO NOTHING')
      .bind(g.id, g.date, g.time ?? '', zaman, k.b, k.r, k.eller, k.iz, z, sure).run();
    const y = await bul(g.id); if (y) return { mac: disa(y) };
    const es = await db.prepare('SELECT * FROM mac WHERE tarih=? AND iz=? AND silindi=0 ORDER BY ABS(zaman-?) LIMIT 1').bind(g.date, k.iz, zaman).first();
    return es ? g.v && !g.aktar ? { benzer: disa(es) } : { mac: disa(es), ayni: 1 } : red(503, 'Kayıt yazılamadı, tekrar dene.');
  }
  const t = u.pathname.match(/^\/mac\/([a-z0-9]{1,40})$/);
  if (t && (m === 'PUT' || m === 'DELETE')) {
    if (!(await yonetici(ist, db))) red(401, 'Önce Şevki olarak giriş yap.');
    const k = m === 'PUT' ? kadro(await govde(ist)) : null, e = await bul(t[1]), z = Date.now();
    if (!e) red(404, 'Maç bulunamadı.');
    if (e.silindi) return { mac: disa(e) };
    await db.batch([
      db.prepare("INSERT INTO gecmis (mac,islem,onceki,zaman) SELECT id,?,json_object('b',b,'r',r,'eller',eller),? FROM mac WHERE id=?").bind(k ? 'duzelt' : 'sil', z, e.id),
      k ? db.prepare('UPDATE mac SET b=?,r=?,eller=?,iz=?,rev=' + YENIREV + ' WHERE id=?').bind(k.b, k.r, k.eller, k.iz, e.id)
        : db.prepare('UPDATE mac SET silindi=1,rev=' + YENIREV + ' WHERE id=?').bind(e.id)]);
    return { mac: disa(await bul(e.id)) };
  }
  if (m === 'POST' && u.pathname === '/giris') {
    const g = await govde(ist), s = String(g.sifre ?? '');
    await sinir(db, 'giris', ip, 15 * DK, 8, 40, 'Çok fazla deneme oldu. 15 dakika sonra tekrar dene.');
    const a = await db.prepare("SELECT deger FROM ayar WHERE ad='sifre'").first();
    if (a) { const [tuz, oz] = a.deger.split(':'); if (!/^\d{6}$/.test(s) || await sifreOzet(s, tuz) !== oz) red(401, 'Şifre yanlış.'); }
    else {
      if (!/^\d{4}$/.test(s) || eskiOzet(s) !== ESKI) red(401, 'Şifre yanlış.');
      if (g.yeni == null) return { yeni: 1 };
      if (!/^\d{6}$/.test(g.yeni)) red(400, 'Yeni şifre 6 rakam olmalı.');
      const tuz = rasgele(16), w = await db.prepare("INSERT INTO ayar VALUES ('sifre',?) ON CONFLICT(ad) DO NOTHING").bind(tuz + ':' + await sifreOzet(g.yeni, tuz)).run();
      if (!w.meta.changes) red(409, 'Şifre az önce belirlendi, onunla gir.');
    }
    const anahtar = rasgele(32);
    await db.batch([db.prepare('INSERT INTO oturum VALUES (?,?)').bind(await sha(anahtar), Date.now()), db.prepare("DELETE FROM deneme WHERE tur='giris' AND ip=?").bind(ip)]);
    return { anahtar };
  }
  /* şifre belirlendi mi: giriş ekranı 4 mü 6 mı hane isteyeceğini buradan bilir */
  if (m === 'GET' && u.pathname === '/durum') return { hane: (await db.prepare("SELECT 1 FROM ayar WHERE ad='sifre'").first()) ? 6 : 4 };
  if (m === 'POST' && u.pathname === '/cikis') {
    await db.prepare('DELETE FROM oturum WHERE ozet=?').bind(await sha((ist.headers.get('Authorization') || '').replace(/^Bearer /, ''))).run(); return { tamam: 1 };
  }
  red(404, 'Böyle bir adres yok.');
}
export default {
  async fetch(ist, env) {
    const o = ist.headers.get('Origin'), izin = (env.IZINLI || '').split(',').includes(o);
    const bas = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff', ...(izin && { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE', 'Access-Control-Allow-Headers': 'Authorization,Content-Type', 'Access-Control-Max-Age': '86400' }) };
    if (ist.method === 'OPTIONS') return new Response(null, { status: 204, headers: bas });
    try {
      if (ist.method !== 'GET' && !izin) red(403, 'Bu sayfadan yazılamaz.');
      const c = await yol(ist, env);
      return new Response(typeof c === 'string' ? c : JSON.stringify(c), { headers: bas });
    } catch (e) {
      if (!(e instanceof Hata)) console.error(e);
      return new Response(JSON.stringify({ hata: e instanceof Hata ? e.message : 'Sunucuda bir sorun oldu, tekrar dene.' }), { status: e.kod || 500, headers: bas });
    }
  }
};
