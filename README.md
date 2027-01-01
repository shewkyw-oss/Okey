# Okey

Telefon için okey skor uygulaması.

- `index.html`: uygulama. GitHub Pages ile `main` dalının kök klasöründen yayınlanır.
- `worker/`: ortak veri tabanı (Cloudflare Worker ve D1). Bütün maçlar, 2026 arşivi dahil, burada tutulur.
  - `sema.sql`: tablolar. `arsiv-2026.sql`: 2026 maçları, kurulumda bir kez yüklenir.
- Maçı herkes ekler. Düzeltme, silme ve eski güne yazma yalnızca şifreyle giren Şevki'dedir; sunucu denetler.
- İnternet yoksa maç telefonda bekler, bağlantı gelince gönderilir.
