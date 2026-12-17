# GAME TEST REPORT — QUESTORA ONLINE RELEASE + LOCAL 2 PLAYER BATTLE

**Tanggal Pengujian:** 17 Desember 2026
**Lingkungan Uji:** Google Chrome Headless via `playwright-core` terhadap **Pure Static HTTP Server** pada subpath `/questora-online/` (mensimulasikan GitHub Pages `https://<user>.github.io/<repo>/` tanpa `server.js`, tanpa Express, dan tanpa Socket.IO).
**Skrip Uji Otomatis:** `tests/e2e_online_release.js` & `tests/check_answers.test.js`
**Status Akhir:** **30/30 E2E Checks PASS + 55/55 Soal PASS (0 Error)**

---

## 1. Pengujian Arsitektur Static & Identitas Visual

| Pemeriksaan | Hasil | Detail Aktual |
|---|---|---|
| Subpath Static Hosting (`/questora-online/`) | **PASS** | Seluruh CSS, JS module, JSON, gambar, dan font dimuat menggunakan path relatif tanpa 404. |
| Identitas Visual QUESTORA | **PASS** | Logo pixel QUESTORA, maskot Qori, peta dunia, sprite, dan 4 font lokal (`Press Start 2P`, `Pixelify Sans`, `Silkscreen`, `Atkinson Hyperlegible`) tampil utuh. |
| Ketahanan Tanpa Backend | **PASS** | Endpoint `/api/*` dan `/socket.io/*` sengaja diblokir (404) pada server uji; tidak ada error toast palsu dan seluruh game berjalan mandiri di browser. |
| Console / Page / Asset Error | **PASS** | `0` uncaught JS exception, `0` console error, `0` kegagalan muat aset. |

---

## 2. Pengujian Khusus: Racing Battle — Mode VS 2 Pemain

| Skenario Uji | Hasil | Bukti & Observasi |
|---|---|---|
| Halaman `CHOOSE BATTLE MODE` | **PASS** | Menampilkan pilihan **Solo Adventure** dan **Local 2 Player VS**, input nama Player 1 & Player 2, pilihan avatar & warna mobil, serta tombol **Lewati Nama & Langsung Mulai** (`PLAYER 1` & `PLAYER 2`). |
| Gerakan Kendaraan Terhubung Jawaban | **PASS** | Diuji diam selama 700ms setelah `GO!`: posisi Player 1 = `0 m` dan Player 2 = `0 m`. Mobil terbukti **tidak bergerak sendiri** tanpa jawaban benar. |
| Soal Independen Antar-Pemain | **PASS** | Player 1 dan Player 2 menerima nomor soal yang berbeda secara bersamaan dari bank soal terverifikasi tanpa pengulangan dalam satu pertandingan. |
| Isolasi State (P1 Benar, P2 Belum Menjawab) | **PASS** | Saat Player 1 menjawab benar: skor & jarak Player 1 bertambah, mobil Player 1 mendapat boost, sementara skor Player 2 tetap `0`, jarak `0 m`, dan soal Player 2 tetap aktif bisa dijawab. |
| Penalti & Isolasi (P2 Salah) | **PASS** | Saat Player 2 menjawab salah: skor Player 1 tidak berubah, Player 2 mendapat `0` poin, `0` boost maju, `wrongAnswers = 1`, dan efek tersendat ringan. |
| Jawaban Berdekatan / Bersamaan | **PASS** | Kedua pemain menjawab pada waktu berdekatan; kedua skor, jumlah benar, dan jarak terbarui akurat tanpa race condition. |
| Kontrol Keyboard Independen | **PASS** | Player 1 (`A`/`D` navigasi, `S`/`1-4` pilih, `W` turbo) dan Player 2 (`ArrowLeft`/`ArrowRight` navigasi, `ArrowDown`/`Enter` pilih, `ArrowUp` turbo) bekerja terpisah. |
| Kontrol Touchscreen | **PASS** | Masing-masing pemain memiliki kolom kartu soal, tombol navigasi cepat, dan tombol Turbo sendiri dengan tinggi tombol ≥ `44–54px`. |
| Mencapai Garis Finis & `RACE RESULTS` | **PASS** | Pemain pertama yang mencapai `1000 m` memicu layar **RACE RESULTS** lengkap dengan animasi kemenangan pixel-art, skor, benar, salah, jarak, durasi, dan nama pemenang. |
| Hasil Seri (Draw / Tie) | **PASS** | Saat waktu habis dengan jarak dan skor imbang, tampil banner **`HASIL SERI! KEDUA PEMAIN SAMA HEBAT!`**. |
| Tombol `Rematch` Tanpa Refresh | **PASS** | Klik **Rematch** mereset skor, combo, boost, dan jarak kedua pemain kembali ke `0` tanpa me-refresh halaman. |
| Tombol `Ganti Pemain` & Refresh Browser | **PASS** | Tombol **Ganti Pemain** kembali ke pengaturan nama/avatar; refresh browser di tengah rute `#/game` memulihkan sesi dari `sessionStorage` tanpa crash. |
| Riwayat `localStorage` 2 Pemain | **PASS** | Menyimpan hasil ke `battleHistory` dengan nama kedua pemain (`Raka SD6 vs Hana SD6`) beserta pemenang di perangkat lokal. |

---

## 3. Pengujian Keenam Mode Permainan (Solo & Local 2 Player)

| # | Mode Permainan | Mode Solo | Mode Local 2 Player VS | Status |
|---|---|---|---|---|
| 01 | **Racing Battle** | Balap 2D vs Robot (mudah/normal/sulit) + Turbo | **Split-Screen Real-Time**: 2 jalur kendaraan & 2 panel soal simultan | **PASS** |
| 02 | **Quiz Battle** | Duel 5 ronde vs Robot + kalkulasi damage kecepatan | Duel 5 ronde bergantian antar 2 siswa (HP, skor & soal terpisah) | **PASS** |
| 03 | **Puzzle Challenge** | Susun 3 gambar 3×3, soal membuka langkah geser | Giliran 2 pemain pada puzzle kesulitan setara (12 langkah acak), catat langkah & waktu | **PASS** |
| 04 | **Treasure Hunt** | Eksplorasi hutan 2D, D-pad/WASD, batu penjaga, 3 kunci + peti | Perburuan bergantian antar 2 pemain dengan pencatatan kunci, peti, koin & skor masing-masing | **PASS** |
| 05 | **Survival Battle** | Arena 6 petarung (1 Pemain + 5 Bot) | Arena 6 petarung (Player 1 + Player 2 + 4 Bot) dengan ronde bertahan hidup bergantian | **PASS** |
| 06 | **Tower Defense** | Soal → energi → bangun 3 jenis menara, 6 gelombang monster | Pertahanan bergantian 3 gelombang cepat & perbandingan gelombang/HP markas/skor | **PASS** |

---

## 4. Verifikasi 55 Soal Pendidikan

- **Matematika:** `30/30` soal dirender di browser, gambar bangun/diagram/opsi termuat (`naturalWidth > 0`), dan kunci jawaban diverifikasi lulus.
- **Bahasa Indonesia:** `25/25` soal beserta `8/8` teks bacaan dirender utuh tanpa teks terpotong, tangkapan soal asli termuat, dan kunci jawaban diverifikasi lulus.
- **Unit Test Varian Salah/Parsial:** `55` jawaban benar diterima dan `120` kombinasi jawaban salah/kosong/parsial ditolak dengan akurat (`tests/check_answers.test.js`).

---

## 5. Pengujian Responsivitas 5 Resolusi Target

| Resolusi | Kategori Perangkat | Layout Racing VS | Tinggi Tombol Opsi | Horizontal Overflow | Status |
|---|---|---|---|---|---|
| `360 × 800` | HP Android Kecil (Portrait) | 1 Kolom Bertumpuk Nyaman + HUD Bersama | `54 px` | `0 px` | **PASS** |
| `375 × 812` | Smartphone (Portrait) | 1 Kolom Bertumpuk Nyaman + HUD Bersama | `54 px` | `0 px` | **PASS** |
| `390 × 844` | HP Android / iPhone Modern (Portrait) | 1 Kolom Bertumpuk Nyaman + HUD Bersama | `54 px` | `0 px` | **PASS** |
| `768 × 1024` | Tablet | 2 Kolom Seimbang (Kiri P1 / Kanan P2) | `54 px` | `0 px` | **PASS** |
| `1366 × 768` | Laptop / Proyektor Kelas | 2 Kolom Seimbang (Kiri P1 / Kanan P2) | `54 px` | `0 px` | **PASS** |

*(Tersedia juga tombol **Mode Layar** di atas lintasan untuk beralih antara tampilan 2 Kolom / Bertumpuk kapan saja, serta otomatis menjadi 2 Kolom saat HP diputar ke posisi Landscape `≥ 640px`).*
