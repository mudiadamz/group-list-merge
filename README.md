# List Lengkap

**Tempel semua versi list dari grup WA, langsung jadi satu list yang lengkap.**

<div align="center">

[<img src="docs/demo.gif" width="340" alt="Video: tiga versi list futsal ditempel, Sari dan Dodi yang sempat hilang ketahuan, lalu list lengkapnya siap dikirim">][live]

### [Coba sekarang, gratis][live]

Langsung jalan di HP. Tanpa daftar, tanpa pasang aplikasi.

</div>

[live]: https://mudiadamz.github.io/group-list-merge/

## Pernah begini?

"Yang ikut futsal lanjutkan list ya." Sari menyalin list-nya, menambah namanya, lalu kirim. Di menit yang sama Dodi menyalin versi yang belum ada Sari. Orang berikutnya melanjutkan versi Dodi, dan nama Sari hilang.

Akhirnya ada yang harus scroll ke atas dan mencocokkan list satu per satu. Di sini semua versinya tinggal ditempel.

## Yang kamu dapat

- **Tidak ada yang ketinggalan diam-diam.** Nama yang ada di versi lama tapi hilang di versi baru disebut di paling atas.
- **Satu list yang rapi.** Setiap nama sekali, nomornya urut lagi, judul dan catatannya ikut.
- **Pemain dan Cadangan tetap terpisah.** Kalau list-nya punya beberapa bagian, semuanya ikut, masing-masing dengan judul dan nomornya sendiri.
- **Kamu yang memutuskan.** Budi dan Budi S orang yang sama? Budi batal ikut? Halaman ini bertanya, tidak menebak.
- **Langsung kirim balik ke grup.** Salin, atau kirim ke WhatsApp.
- **Chat grupmu tetap di HP kamu.** Tidak dikirim ke mana pun, tidak disimpan.

## Cara pakainya

| 1. Tempel chatnya | 2. Cek yang ditanyakan | 3. Kirim list-nya |
|---|---|---|
| <img src="docs/paste.png" width="240" alt="Chat grup dengan beberapa versi list yang ditempel di kotak"> | <img src="docs/result.png" width="240" alt="2 nama sempat hilang: Sari, Dodi. Di bawahnya pertanyaan apakah Budi batal ikut"> | <img src="docs/ready.png" width="240" alt="List Futsal Jumat dengan enam nama, siap dikirim ke WhatsApp"> |

Di grup, tekan lama satu list, pilih list yang lain, lalu salin. Kalau di HP kamu tidak bisa sekaligus, tempel satu per satu, yang paling baru di bawah. Kalau jam kirimnya ikut tersalin dan jelas, urutannya dibaca dari situ.

## Cocok buat siapa?

Futsal dan badminton, arisan, pesan makan bareng, patungan, acara sekolah, kerja bakti. Grup mana pun yang daftarnya "copy, tambah nama, kirim lagi".

## Yang sering ditanya

**Chatnya harus rapi?** Tidak. Ikut tersalin `[23/12 19.02] Budi:` tidak apa-apa, obrolan di antaranya juga. Nomornya boleh `1.`, `1)`, `1` saja, atau `-`. Beberapa nama dalam satu baris, seperti `1. Andi 2. Budi 3. Sari`, juga kebaca.

**Kalau orangnya memang batal?** Ketuk **Batal ikut** di namanya. Salah ketuk bisa dibatalkan. Kalau di chat ada "Budi batal", kamu ditanya dulu, namanya tidak langsung dihapus.

**Tempatnya terbatas?** Kalau nomor kosongnya ditulis, atau ada tulisan seperti "maks 10 orang", kamu diberi tahu kalau namanya lebih banyak dari tempatnya.

**List-nya ada Pemain dan Cadangan?** Keduanya jadi satu list dengan dua bagian. Begitu juga Kiper, Waiting list, Tim A dan Tim B, Hadir dan Tidak hadir, Dewasa dan Anak. Yang pindah dari Cadangan ke Pemain dihitung satu orang, di tempatnya yang paling baru. Kalau satu bagian tidak ada lagi di versi terbaru, namanya tetap kelihatan dan kamu ditanya.

**Ada dua list yang beda di satu chat?** Misalnya futsal dan arisan. Kamu pilih mau pakai yang mana. Keduanya tidak dicampur.

**Bisa salah baca?** Bisa. Baris yang tidak masuk list ditunjukkan di bawah, jadi cek dulu sebelum dikirim. Nama tanpa nomor, atau yang cuma dipisah koma, belum kebaca. Judul bagian yang tidak umum, misalnya nama menu, baru kebaca sebagai bagian kalau chatnya disalin bersama nama pengirimnya. Nama yang tidak pernah ada di chat yang kamu tempel juga tidak bisa ketahuan.

**Tersimpan di mana?** Tidak di mana-mana. Begitu halamannya ditutup, chatnya hilang.

## Mau yang seperti ini untuk usaha Anda?

Saya juga memasang otomatisasi untuk usaha, misalnya pesanan dari chat yang langsung tercatat atau rekap yang terkirim sendiri.

**[Lihat jasa otomatisasinya](https://admuiux.com/checkout/jasa-automation)**

---

## Buat developer

- Halaman statis: HTML, CSS, dan JavaScript biasa (ES modules). Tanpa build step, tanpa dependency.
- Tidak ada request ke host lain: tanpa CDN, web font, atau analytics. `Content-Security-Policy` di `index.html` juga memblokir pengiriman data (`connect-src 'none'`).
- Aturannya pure function tanpa DOM, jadi bisa dipakai di project lain:

  ```js
  import { mergeChat } from "./src/merge-versions.js";
  import { listText } from "./src/list-text.js";

  const result = mergeChat("1. Andi\n2. Sari\n\n1. Andi\n2. Dodi");
  result.people.map(({ name, status }) => [name, status]);
  // [["Andi", "here"], ["Sari", "missing"], ["Dodi", "here"]]
  listText(result); // "1. Andi\n2. Sari\n3. Dodi"
  ```

- `src/read-chat.js` membaca versi list, `src/group-lists.js` memisahkan list yang berbeda, `src/align-sections.js` mencocokkan bagian seperti Pemain dan Cadangan, `src/merge-versions.js` menggabungkan dan menyusun pertanyaannya.
- Test-nya termasuk 1.900 grup buatan yang jawabannya sudah diketahui.

Jalankan di komputer sendiri (ES modules butuh server, tidak bisa dibuka langsung dari file):

```sh
git clone https://github.com/mudiadamz/group-list-merge.git
cd group-list-merge
python -m http.server 8000   # lalu buka http://localhost:8000
node --test "tests/*.test.js" # Node 22
```

Catatan pengerjaan, keputusan tersulit, dan kesalahannya ada di [NOTES.md](NOTES.md).

## English summary

A static page for people in Indonesia who sign up for things in WhatsApp groups by copying a list and adding their name. When two people copy the same version, one name gets lost. Paste every version and get one complete list, with the names that had gone missing on top. Sections such as players and reserves stay apart, each with its own heading and numbers. Anything uncertain (similar names, cancellations, two lists in one chat) is asked, not guessed. Vanilla JavaScript, no dependencies, no build step, no requests to other hosts, nothing stored. MIT licence.

## Pembuatnya

Dibuat oleh [Adam Mudianto](https://mudiadamz.github.io/speaking/), developer lead. Membuat software sejak 2015. Ada yang mau ditanyakan? Sapa saja di [Threads @adm.uiux](https://www.threads.com/@adm.uiux).
