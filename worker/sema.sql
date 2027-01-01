-- Ortak maç listesi. Silinen maç satırı durur (silindi=1), bu yüzden geri getirilebilir.
CREATE TABLE IF NOT EXISTS mac (
  id TEXT PRIMARY KEY, tarih TEXT NOT NULL, saat TEXT NOT NULL DEFAULT '', zaman INTEGER NOT NULL,
  b TEXT NOT NULL, r TEXT NOT NULL, eller TEXT NOT NULL, iz TEXT NOT NULL,
  silindi INTEGER NOT NULL DEFAULT 0, rev INTEGER NOT NULL, eklendi INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS mac_rev ON mac(rev);
CREATE INDEX IF NOT EXISTS mac_iz ON mac(tarih, iz);
-- Düzeltme ve silmelerden önceki hal
CREATE TABLE IF NOT EXISTS gecmis (no INTEGER PRIMARY KEY, mac TEXT NOT NULL, islem TEXT NOT NULL, onceki TEXT NOT NULL, zaman INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ayar (ad TEXT PRIMARY KEY, deger TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS oturum (ozet TEXT PRIMARY KEY, zaman INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS deneme (tur TEXT NOT NULL, ip TEXT NOT NULL, zaman INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS deneme_z ON deneme(tur, zaman);
