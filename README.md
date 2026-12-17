# 🎮 QUESTORA
### Play Smart. Race Further.

**QUESTORA** adalah platform game edukasi berbasis web dengan konsep petualangan pixel-art yang menggabungkan pembelajaran dan permainan interaktif. Dirancang untuk membantu siswa kelas 6 SD berlatih Matematika dan Bahasa Indonesia melalui pengalaman bermain yang kompetitif, menyenangkan, dan mudah diakses.

QUESTORA dapat dimainkan langsung melalui browser tanpa perlu menginstal aplikasi.

<p align="center">
  <strong>🧩 Learn · 🎯 Play · 🏆 Compete</strong>
</p>

---

## 🌟 Tentang QUESTORA

Belajar tidak harus selalu dilakukan melalui buku dan latihan soal konvensional. QUESTORA menghadirkan pendekatan pembelajaran berbasis permainan (*Game-Based Learning*) dengan enam mode permainan yang mengintegrasikan tantangan, pemecahan masalah, strategi, dan evaluasi pengetahuan.

Pemain dapat menjelajahi dunia permainan, menyelesaikan tantangan, mengumpulkan skor, serta berkompetisi bersama teman menggunakan satu perangkat.

## 🕹️ Enam Mode Permainan

| Mode | Deskripsi |
|---|---|
| 🏎️ Racing Battle | Balapan edukatif dengan tantangan soal untuk mendapatkan boost dan mencapai garis finis. |
| ⚔️ Quiz Battle | Duel pengetahuan dengan sistem ronde, skor, dan pertarungan melawan bot atau pemain lain secara bergiliran. |
| 🧩 Puzzle Challenge | Menyelesaikan puzzle melalui tantangan soal dan kemampuan berpikir logis. |
| 🗺️ Treasure Hunt | Menjelajahi lingkungan permainan, menemukan kunci, dan menyelesaikan tantangan untuk memperoleh harta karun. |
| 🛡️ Survival Battle | Bertahan di arena melalui tantangan edukatif dan strategi permainan. |
| 🏰 Tower Defense | Mengumpulkan energi dari jawaban soal dan membangun pertahanan untuk menghadapi gelombang musuh. |

## ⚔️ Local 2 Player VS

QUESTORA menyediakan fitur **Local 2 Player**, yaitu pengalaman bermain dua siswa menggunakan satu perangkat tanpa memerlukan koneksi multiplayer online.

### Racing Battle VS

Fitur unggulan ini memungkinkan dua pemain berkompetisi secara bersamaan:

- Player 1 berada di sisi kiri.
- Player 2 berada di sisi kanan.
- Setiap pemain memiliki area soal tersendiri.
- Soal dan pilihan jawaban berjalan secara independen.
- Skor, boost, dan progres balapan dihitung secara terpisah.
- Jawaban benar memberikan keuntungan dalam balapan.
- Hasil pertandingan menampilkan statistik dan pemenang.

Mode VS pada permainan lainnya menggunakan mekanisme bergiliran (*turn-based*) sesuai karakteristik gameplay masing-masing.

## 📚 Materi Pembelajaran

QUESTORA menyediakan **55 soal latihan terverifikasi** yang terdiri dari:

| Mata Pelajaran | Jumlah |
|---|---:|
| Matematika | 30 soal |
| Bahasa Indonesia | 25 soal |
| **Total** | **55 soal** |

Jenis soal yang didukung meliputi:
- Pilihan ganda.
- Pilihan ganda kompleks.
- Tabel benar atau salah.
- Soal berbasis bacaan.
- Soal dengan ilustrasi, diagram, dan gambar.

Konten pembelajaran disusun berdasarkan sumber materi yang tersedia untuk kegiatan pembelajaran kelas 6 SD.

## 🎨 Desain dan Pengalaman Pengguna

QUESTORA menggunakan pendekatan visual pixel-art dengan dunia permainan yang dirancang untuk menghadirkan suasana petualangan retro.

Fitur desain:
- Karakter dan maskot pixel-art.
- Lingkungan permainan interaktif.
- Animasi dan efek suara 8-bit.
- Antarmuka responsif.
- Kontrol keyboard dan touchscreen.
- Tampilan yang disesuaikan untuk HP, tablet, dan laptop.

## 🛠️ Teknologi

| Teknologi | Penggunaan |
|---|---|
| HTML5 | Struktur aplikasi |
| CSS3 | Desain dan layout responsif |
| JavaScript | Logika aplikasi dan permainan |
| JSON | Penyimpanan bank soal |
| LocalStorage | Penyimpanan progres dan riwayat lokal |
| Web Audio API | Efek suara permainan |
| Node.js & Express | Backend versi LAN |
| Socket.IO | Infrastruktur komunikasi real-time pada backend LAN |
| GitHub Pages | Hosting versi statis |

## 🚀 Menjalankan QUESTORA

### 1. Online

Buka website QUESTORA melalui URL deployment GitHub Pages:

`https://dzky27.github.io/questora-online/`

*URL tersebut merupakan alamat target dan harus sudah berhasil di-deploy agar dapat diakses.*

### 2. Menjalankan secara lokal

Clone repository:

```bash
git clone https://github.com/Dzky27/questora-online.git
```

Masuk ke direktori proyek:

```bash
cd questora-online
```

Jalankan menggunakan server lokal statis, misalnya:

```bash
npx serve .
```

Kemudian buka alamat lokal yang ditampilkan oleh terminal.

Tidak perlu menjalankan backend Node.js untuk memainkan versi static.

### 3. Deployment gratis

QUESTORA versi static disiapkan untuk hosting gratis melalui:

- [GitHub Pages](https://pages.github.com/)
- [Cloudflare Pages](https://pages.cloudflare.com/)

Keduanya dapat digunakan untuk menyajikan aplikasi statis tanpa menjalankan server permainan secara terus-menerus.

## 💾 Penyimpanan Data

Pada versi static:
- Progres permainan disimpan di browser melalui LocalStorage.
- Riwayat pertandingan dua pemain tersimpan pada perangkat yang digunakan.
- Data tidak otomatis dikirim ke perangkat guru atau database terpusat.
- Menghapus data browser dapat menghapus progres dan riwayat lokal.

Versi backend LAN tetap disimpan secara terpisah untuk pengembangan fitur kelas dan sinkronisasi antarperangkat.

## 📱 Kompatibilitas

QUESTORA dirancang untuk berbagai ukuran layar:

- Smartphone Android.
- Tablet.
- Laptop.
- Desktop.

Pengalaman Racing Battle VS dapat menyesuaikan tata letak berdasarkan ukuran layar, termasuk tampilan dua kolom dan bertumpuk.

## ⚠️ Batasan Versi

Beberapa fitur yang perlu diperhatikan:

1. Multiplayer online antarperangkat belum menjadi bagian dari rilis static.
2. Racing Battle Local VS dimainkan oleh dua siswa pada satu perangkat.
3. Mode VS lainnya menggunakan mekanisme bergiliran.
4. Hasil permainan tersimpan secara lokal dan belum tersinkronisasi ke dashboard guru.
5. Penilaian pada versi static dilakukan di browser, sehingga tidak ditujukan sebagai sistem ujian berintegritas tinggi.
6. Bank soal saat ini mencakup Matematika dan Bahasa Indonesia, belum termasuk IPAS.

## 🗺️ Pengembangan Selanjutnya

Pengembangan QUESTORA dapat dilanjutkan melalui:
- Multiplayer online antarperangkat.
- Room kelas berbasis kode.
- Dashboard guru terpusat.
- Rekap hasil dan ekspor data siswa.
- Pretest dan posttest.
- Analisis perkembangan belajar.
- Penambahan materi dan bank soal.
- Sistem personalisasi tingkat kesulitan.

## 👨‍💻 Project Information

**Project:** QUESTORA — Educational Game Platform  
**Category:** Educational Game / Game-Based Learning  
**Target Audience:** Siswa kelas 6 Sekolah Dasar  
**Platform:** Web Browser  
**Deployment:** Static Web Hosting

---

<p align="center">
  <strong>QUESTORA</strong><br>
  <em>Play Smart. Race Further.</em><br><br>
  Made for learning through play. 🎮
</p>
