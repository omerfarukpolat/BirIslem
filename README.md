# Bir Kelime Bir İşlem

**Yarışmaya başla** ile önce bir kelime, ardından bir işlem turu oyna. Her tur en fazla 125 puan, yarışma toplamı en fazla 250 puan getirir. İstersen ana ekrandan bölümlerden birini seçip tek başına çalışabilirsin.

- **Bir Kelime** oyununda sekiz harf ve bir jokerle en uzun Türkçe kelimeyi oluştur. Her taşı bir kez kullanabilirsin. Joker istediğin harf olabilir. Harflere dokun veya klavyeyle yaz. En uzun geçerli kelimen otomatik kaydedilir. Geri al, temizle ve karıştır komutları bu kaydı silmez.
- **Bir İşlem** oyununda beş farklı rakam (1–9) ve bir iki basamaklı sayıyla (10–99) üç basamaklı hedefe (100–999) ulaşmaya çalış.

## Oyun modları

- **Tek başına** bölümünde yarışmayı (`/yarisma`), kelimeyi (`/kelime`) veya işlemi (`/game`) seç. Her turun süresini 30 saniye ile 5 dakika arasında ayarlayabilirsin. İşlem sınırı yalnızca sayı turunda geçerlidir.
- **Günün kelimesi** (`/gunun-kelimesi`) ve **günün işlemi** (`/gunun-sorusu`) Türkiye saatiyle gece yarısında yenilenir. Her bölüm için ayrı bir hakkın ve iki dakikan var. Tarayıcı yenilenirse süre işlemeye devam eder ve en iyi sonuç korunur.
- **Karşılıklı** oyunda kelime, işlem veya karışık maç seç. Karışık maçta ilk tur kelimedir ve sonraki turlarda oyun türü sırayla değişir. Aynı cihazda 2–6 kişi sırayla oynar. Çevrimiçi odada en fazla 8 kişi aynı anda oynar. Herkes aynı soruyu görür.
- **Meydan oku** ile kelime, işlem veya iki turluk yarışma için aynı soruları ve puanını içeren bir bağlantı paylaş. Bağlantıdan oynanan sorular sıralamaya girmez.

## Kelime sözlüğü ve puanlama

`src/game/turkish.txt` dosyası [Zemberek-NLP ana sözlüğünden](https://github.com/ahmetaa/zemberek-nlp/blob/62ed4bdf448441e4e4d41309073de860d423db03/morphology/src/main/resources/tr/master-dictionary.dict) türetilmiş, çevrimdışı çalışan bir oyun sözlüğüdür. [Kaynak, değişiklikler ve Apache 2.0 lisansı](public/zemberek-license.txt) uygulamayla birlikte dağıtılır.

Sözlükteki 3–9 harfli tek sözcükler kabul edilir. Türkçe I/İ ayrımı korunur, â/î/û harfleri a/i/u olarak ele alınır. Oyun her elde 3 veya 4 sesli harf ve jokerle en az 7 harflik bir çözüm sağlar. Tur sonunda olası en uzun kelimeler gösterilir.

| En uzun çözüme göre eksik harf | Kelime puanı |
| --- | --- |
| 0 | 100 |
| 1 | 80 |
| 2 | 60 |
| 3 | 45 |
| 4 | 30 |
| 5 | 20 |
| 6 | 10 |

Geçerli kelime yoksa puan sıfırdır. Tek başına ve günlük oyunda işlem turundaki hız bonusu, karşılıklı oyunda ise tur sırası bonusu uygulanır. Aynı uzunlukta kelime bulanlar arasında daha hızlı olan öne geçer. Yarışma toplamı sonuç ekranında gösterilir, sıralamaya her tur kendi puanıyla girer.

## İşlem puanlaması

Oyun bitince en kısa çözüm gösterilir. Çözücü olasılıkları bir Web Worker içinde tarar.

| Fark (en iyi olası sonuca göre) | Yakınlık puanı |
| --- | --- |
| Tam isabet | 100 |
| 1 | 80 |
| 2 | 70 |
| 3–5 | 60 |
| 6–10 | 45 |
| 11–20 | 30 |
| 21–50 | 15 |
| 51+ | 0 |

**Hız bonusu (tek başına, günün sorusu):** en yakın sonuca ilk 10 saniyede ulaşıldıysa yakınlık puanının %25'i eklenir (en fazla 125 puan); bonus 2. dakikanın sonunda doğrusal olarak sıfıra iner. Süre ayarından bağımsızdır: aynı hız her ayarda aynı bonusu getirir. Bonus yakınlık puanıyla orantılı olduğu için hızlı ama uzak bir sonuç, yavaş ama tam bir sonucu geçemez.

**En iyi olası sonuç:** soruların ~%99'unda hedef tam olarak bulunabilir; bulunamadığında fark, çözücünün bulduğu en iyi sonuca göre hesaplanır. En iyi sonuç her zaman sınırsız işlemle hesaplanır; işlem hakkı seçen oyuncu kendine zorluk koyar, kolay puan almaz.

**Karşılıklı modlar:** hız bonusu yerine tur sırası bonusu eklenir. Sıra önce farka, fark eşitse süreye göredir: 1. +25, 2. +15, 3. +10, diğerleri +5 (yakınlık puanı alanlar). Toplam puan eşitse daha çok tur kazanan öne geçer.

**Anonim oyuncular:** Google hesabı olmadan "Anonim kaydet" seçen oyuncunun ya da Hesap'tan anonim moda geçen Google kullanıcısının skorları `privateScores` koleksiyonunda tutulur. Kurallar gereği bu kayıtları yalnızca sahibi okuyabilir; anonim oyuncu sıralamada yalnızca kendini görür. Anonim moda geçince geçmiş skorlar da herkese açık sıralamadan taşınır. Anonim hesap Google'a bağlanınca kimliği ve skorları korunur.

**Sıralama:** varsayılan ölçüt, her oyuncunun dönemdeki en iyi 20 oyununun toplamı. Toplam, ortalama, rekor ve oyun sayısına göre de sıralanabilir. Ekim 2026'daki bu değişiklikten önce kaydedilen skorlar da sıralamada sayılmaya devam eder.

## Geliştirme

Gereksinim: Node.js 20.19+ (22 önerilir).

```bash
npm install
cp .env.example .env   # Firebase bilgilerini gir
npm run dev            # http://localhost:3000
```

| Komut | Açıklama |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` | Tip denetimi + üretim derlemesi (`build/`) |
| `npm run preview` | Derlemeyi yerelde sun |
| `npm test` | Birim testleri (Vitest): oyun motoru, puanlama, çözücü, oda mantığı |
| `npm run e2e` | Uçtan uca testler (Playwright) |
| `npm run emulators` | Firebase Auth + Firestore emülatörleri (firebase-tools gerekir) |
| `npm run store:assets` | Mağaza ekran görüntüleri, öne çıkan görsel ve simgeler (`store/`) |

Firebase ayarları olmadan da oyun (tek başına, günün sorusu, aynı cihazda) tamamen çalışır; giriş, sıralama ve çevrimiçi odalar gizlenir.

**Emülatörle çalışmak:** `npm i -g firebase-tools`, ardından `npm run emulators`. `.env` içinde `REACT_APP_USE_EMULATORS=true` yapıp `npm run dev`. Çevrimiçi oda testini de kapsayan uçtan uca testler için: `E2E_EMULATORS=1 npm run e2e`.

## Teknoloji

- [Vite](https://vite.dev) + [Preact](https://preactjs.com) + [Signals](https://preactjs.com/guide/v10/signals/) + [preact-iso](https://github.com/preactjs/preact-iso) yönlendirici, TypeScript
- Firebase (Auth, Firestore) yalnızca gerektiğinde yüklenir; açılışta indirilen JavaScript ~35 KB (gzip)
- Yazı tipleri: Barlow ve Barlow Condensed (yerel, yalnızca latin + latin-ext)

Kod düzeni:

```
src/game/        Saf oyun mantığı: kurallar, tur motoru, puanlama, çözücü, günün sorusu
src/components/  Tur oynatıcı, sonuç ve maç tabloları, ortak arayüz parçaları
src/screens/     Sayfalar (tek başına, günün sorusu, sıralama, karşılıklı, çevrimiçi oda)
src/services/    Firebase (tembel yüklenir)
src/state/       Ayarlar, oturum, ses, yerel istatistikler
e2e/             Playwright testleri
```

## Yayınlama

Vercel ayarları `vercel.json` içinde (Vite, çıktı klasörü `build/`, tek sayfa yönlendirmesi). Ortam değişkenleri eski adlarıyla (`REACT_APP_FIREBASE_*`) kullanılmaya devam eder.

### Firebase kurulumu

1. **Authentication → Sign-in method:** Google'ı etkinleştir. Çevrimiçi odalara girişsiz katılım ve anonim skor kaydı için **Anonim** girişi de etkinleştir (kapalıysa oyuncudan Google ile giriş istenir).
2. **Firestore kuralları:** Firebase Console → Firestore Database → Rules'a `firestore.rules` içeriğini yapıştırıp Publish, ya da `firebase deploy --only firestore:rules`.
   - Eski çevrimiçi oda denemesinin `gameRooms` kuralı bu dosyada bilerek yok: yeni sürüm `rooms` koleksiyonunu kullanıyor. Kurallar yayınlanınca `gameRooms` erişime kapanır; içindeki eski kayıtlar silinmez.
   - Skorlar yalnızca Google ile giriş yapmış kullanıcı tarafından, kendi adına ve bir kez yazılabilir; günün sorusu kullanıcı başına günde bir kayıttır.
   - Anonim skorlar (`privateScores`) ve oyuncu tercihleri (`profiles`) yalnızca sahibine açıktır; listelenemez, başkası okuyamaz.
   - Odalar kodla okunur, listelenemez; turu yalnızca oda sahibi ilerletir, oda sahibi koparsa bir oyuncu yönetimi devralabilir; herkes yalnızca kendi sonucunu, o anki tur için bir kez gönderebilir.
3. **(İsteğe bağlı) Eski odaları temizleme:** Firestore → TTL ilkeleri'nde `rooms`, `players` ve `results` koleksiyon grupları için `expiresAt` alanını seç. Odalar 24 saat sonra silinir.

### Mobil uygulamalar

Google Play (Trusted Web Activity) ve App Store (WKWebView kabuğu) için adım adım rehber: [docs/magazalar.md](docs/magazalar.md). Site çevrimdışı da açılır (`pwa/sw.js`); gizlilik politikası `/gizlilik` adresinde, hesap silme Hesap ekranında.

### Sıralama

Yeni puanlama sistemiyle kaydedilen skorlar `v: 2` alanı taşır ve sıralamada yalnızca bunlar listelenir; eski kayıtlar silinmez. Yeni kayıtlarda e-posta adresi saklanmaz.

## Lisans

Uygulama kodu MIT lisanslıdır. Oyun sözlüğünün kaynak ve lisans bilgileri [ayrı dosyada](public/zemberek-license.txt) bulunur.
