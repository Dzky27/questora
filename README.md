# QUESTORA ONLINE — Play Smart. Race Further.
**Rilis Online Statis & QUESTORA LOCAL BATTLE (Local 2 Player VS) — Kelas 6 SD**

Platform game edukasi bergaya pixel-art untuk latihan **Matematika (30 soal)** dan **Bahasa Indonesia (25 soal)** siswa kelas 6 SD. Dirancang agar berjalan **100% sebagai website statis gratis** (GitHub Pages / Cloudflare Pages) tanpa memerlukan server Node.js aktif, kartu kredit, maupun login akun.

Dikembangkan untuk kegiatan *Pendampingan Pembelajaran TKA Berbasis Gim Edukasi untuk Meningkatkan Pemahaman Siswa Kelas VI SD Negeri 3 Susukan* (Universitas Kuningan, Fakultas Ilmu Komputer, Program Studi Teknik Informatika; Dosen Pengampu: Dr. Ida Hamidah, M.Pd.).

---

## Fitur Utama Rilis Online Ini

1. **Enam Mode Permainan Lengkap (100% Berfungsi di Browser)**
   - **01. Racing Battle** — Balapan 2D pixel-art (mendukung **Solo vs Robot** & **Split-Screen Local 2 Player VS**).
   - **02. Quiz Battle** — Duel 5 ronde melawan Robot atau Teman 1 layar; kecepatan menjawab menentukan besar serangan.
   - **03. Puzzle Challenge** — Menyusun puzzle gambar 3×3; jawaban soal membuka langkah geser (Solo & VS 2 Pemain).
   - **04. Treasure Hunt** — Eksplorasi hutan 2D dengan D-Pad/keyboard, membuka batu penjaga dengan soal, mencari 3 kunci & peti harta (Solo & VS 2 Pemain).
   - **05. Survival Battle** — Arena bertahan hidup melawan eliminasi soal (Solo + 5 Bot, atau 2 Pemain + 4 Bot).
   - **06. Tower Defense** — Menjawab soal menjadi energi untuk membangun menara penahan gelombang monster (Solo & VS 2 Pemain).

2. **QUESTORA LOCAL BATTLE (2 Siswa pada 1 Perangkat)**
   - Halaman **CHOOSE BATTLE MODE**: pilih **Solo Adventure** atau **Local 2 Player VS**.
   - Pengaturan nama & avatar Player 1 dan Player 2, dilengkapi tombol **Lewati Nama & Langsung Mulai** (`PLAYER 1` vs `PLAYER 2`).
   - **Racing Battle VS 2 Pemain**:
     - Dua jalur balapan simultan (Player 1 di sisi kiri, Player 2 di sisi kanan).
     - Dua panel soal independen dari bank 55 soal terverifikasi.
     - State, skor, boost, turbo, dan jarak balapan terpisah penuh (tidak pernah tercampur).
     - Gerakan kendaraan **100% terhubung dengan jawaban** (kendaraan tidak jalan sendiri tanpa menjawab).
     - Layar **RACE RESULTS** bergaya pixel-art dengan statistik lengkap kedua pemain, tombol **Rematch**, **Ganti Pemain**, dan **Kembali ke Menu**.

3. **55 Soal Latihan Terverifikasi & Pembahasan Lengkap**
   - **30 Soal Matematika** + **25 Soal Bahasa Indonesia** (8 teks bacaan).
   - Mendukung soal Pilihan Ganda, Pilihan Ganda Kompleks (pilih > 1), dan Tabel Benar/Salah.
   - Seluruh gambar bangun datar, diagram, tabel, dan tangkapan soal asli tersedia secara lokal dengan path relatif.

4. **Responsif untuk HP Android, Tablet, dan Laptop**
   - Teruji pada resolusi `360×800`, `375×812`, `390×844`, `768×1024`, dan `1366×768`.
   - Pada layar HP portrait sempit, Racing Battle VS otomatis menata dua area pemain secara bertumpuk agar teks soal tetap besar dan nyaman dibaca, disertai tombol pengubah mode tampilan & dukungan mode landscape dua kolom.

5. **Arsitektur Static-First + Arsip Backend Utuh**
   - Berjalan langsung di **GitHub Pages** atau **Cloudflare Pages**.
   - Progres XP, koin, lencana, dan riwayat pertandingan 2 pemain disimpan secara lokal di perangkat melalui `localStorage` (dengan pengaman error storage).
   - Implementasi server Wi-Fi kelas lama (`backend-archive/server.js`) tetap dipertahankan sebagai arsip terpisah bila sewaktu-waktu dibutuhkan di jaringan LAN lokal.

---

## Struktur Folder `QUESTORA-ONLINE/`

```text
QUESTORA-ONLINE/
├── index.html                     # Entrypoint utama aplikasi web statis
├── .nojekyll                      # Konfigurasi GitHub Pages (menonaktifkan pemrosesan Jekyll)
├── _headers                       # Konfigurasi caching & security header Cloudflare Pages
├── wrangler.jsonc                 # Konfigurasi deployment statis Cloudflare Pages/Workers Assets
├── .github/workflows/deploy.yml   # GitHub Actions otomatis untuk GitHub Pages
├── css/styles.css                 # Sistem desain pixel-art & layout responsif Split-Screen VS
├── js/
│   ├── main.js                    # Router SPA, Beranda, Dunia, Profil & Riwayat Battle
│   ├── play.js                    # CHOOSE BATTLE MODE, Setup 2 Pemain, Game Shell & RACE RESULTS
│   ├── store.js                   # PlayerState terpisah & penyimpanan localStorage aman
│   ├── api.js                     # Evaluasi jawaban lokal mandiri + kompatibilitas opsional server
│   ├── answers_data.js            # Kunci jawaban & pembahasan 55 soal terverifikasi
│   ├── pool.js                    # Pengacak soal independen per pemain tanpa duplikasi
│   ├── qui.js                     # Renderer soal (PG, PG Kompleks, Matriks Benar/Salah)
│   ├── audio.js                   # Efek suara 8-bit WebAudio dengan fallback autoplay aman
│   └── games/
│       ├── race_vs.js             # Racing Battle — Mode VS 2 Pemain (2 jalur & 2 area soal)
│       ├── race.js                # Racing Battle — Mode Solo vs Robot
│       ├── quiz.js                # Quiz Battle (Solo vs Robot & Local 2P VS)
│       ├── puzzle.js              # Puzzle Challenge (Solo & Local 2P VS)
│       ├── treasure.js            # Treasure Hunt (Solo & Local 2P VS)
│       ├── survival.js            # Survival Battle (Solo & Local 2P VS)
│       └── defense.js             # Tower Defense (Solo & Local 2P VS)
├── data/questions.public.json     # Bank 55 soal & 8 teks bacaan
├── assets/                        # Seluruh aset lokal (logo, Qori, sprite, bg, font, gambar soal)
├── backend-archive/               # Arsip server Node.js/Socket.IO Wi-Fi kelas lama (tidak dihapus)
├── ONLINE_DEPLOYMENT_GUIDE.md     # Panduan cepat 3 menit rilis ke GitHub Pages / Cloudflare Pages
├── GAME_TEST_REPORT.md            # Laporan hasil pengujian otomatis 6 game, 55 soal & 5 resolusi
└── KNOWN_LIMITATIONS.md           # Catatan batasan teknis secara jujur dan transparan
```

---

## Cara Cepat Deploy Online Gratis (Untuk Kegiatan Besok)

Baca panduan langkah-demi-langkah di **[ONLINE_DEPLOYMENT_GUIDE.md](ONLINE_DEPLOYMENT_GUIDE.md)**:
- **Opsi A (Tercepat — 1 Menit Tanpa Git):** Buka Cloudflare Pages → *Upload assets* → tarik file `QUESTORA-ONLINE-READY.zip` atau folder `QUESTORA-ONLINE` → langsung dapat link publik `https://questora-....pages.dev`!
- **Opsi B (Target Utama — GitHub Pages):** Upload isi folder `QUESTORA-ONLINE` ke repository GitHub publik → aktifkan *Settings → Pages → GitHub Actions* (atau *Deploy from branch*) → langsung online di `https://<username>.github.io/<repo>/`!
