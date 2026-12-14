# WebScope 0.5 · Görevler

- [x] P0.0 Mevcut kaynaklar, testler, çalışma şekli ve arayüz incelendi. Önceki sürüm yedeklendi.
- [x] P0.1 Yalnızca yerel sunucu. SSRF, adres, zaman aşımı, kota ve hesap erişimi testleri.
- [x] P1.1 Teknik hatalar, çözüm önerileri, teknoloji kanıtları ve iki dilde raporlama.
- [x] P1.2 Yeni görsel tasarım, hareket, özet, analiz ve rapor ekranları.
- [x] P1.3 Kıyaslama, geçmiş, kişisel hesap, PDF ve JSON regresyonları.
- [x] P2.1 Karanlık ve açık temalar, mobil yerleşim, klavye ve azaltılmış hareket.
- [x] P2.2 Temiz npm kurulumu, gerçek analizler ve güncel README.

## 14 Aralık 2026 · Doğrulama

- Windows, Node.js 26.15.0, npm 11.21.3. Boş bir klasöre yalnızca kaynaklar kopyalandı. `npm install` ardından `npm start` ile ilk derleme, SQLite açılışı, statik dosyalar ve /api/session doğrulandı. npm, esbuild postinstall izni hakkında uyarı verdi. Ek ayar yapılmadan derleme tamamlandı.
- `npm test` ile 40/40 test geçti. Adresler, yönlendirmeler, DNS sabitleme, bağlantı bütçeleri, başlıklar, teknik öneriler, kişisel veri erişimi ve hız sınırları kontrol edildi. `npm audit` bilinen açık bildirmedi.
- Temiz kurulumda `example.com` için HTTP 200, geçerli TLS, DNS, 9 SEO kontrolü ve 7 güvenlik kontrolü alındı. 127.0.0.1, 192.168.0.1, 10.0.0.1 ve 169.254.169.254 engellendi.
- `npm run e2e` ile 11/11 Playwright senaryosu geçti. Canlı analiz ve kıyaslama, iki profilde Chrome ile Lighthouse, iptal, alt kaynak denetimi, geçmiş, hesap yalıtımı, gerçek Lighthouse JSON içe aktarma ve iki dilde PDF indirme denendi.
- Chrome ile 320–1920 piksel arasında seçilen ekran genişlikleri, iki tema ve dil, örnek ekranlarda axe, duraklatma ve sistem hareket tercihi kontrol edildi. Klavyeyle hesap penceresi açılıp kapatıldı, odağın dönüşü, URL gönderimi ve sorun merkezi doğrulandı.
- Yerel ölçümde Chrome kullanıldı. Edge, diğer Chromium sürümleri, fiziksel telefonlar ve isteğe bağlı Google PageSpeed servisi bu turdaki canlı test kapsamı dışındadır.
