# Panduan Jaringan Lokal (LAN) untuk Lokakarya

Skenario: **satu laptop guru = server**, 52 siswa membuka QUESTORA lewat **Wi-Fi yang sama** memakai alamat IP laptop guru, mis. `http://192.168.1.10:8000`.

## Syarat
- Laptop guru dan semua perangkat siswa di **satu Wi-Fi/hotspot yang sama** (bukan jaringan tamu yang memisahkan perangkat — banyak router sekolah memakai "client isolation" yang MEMBLOKIR komunikasi antar-perangkat; bila itu terjadi, pakai hotspot ponsel guru atau router pribadi).
- Firewall Windows mengizinkan Node.js pada jaringan Private (lihat `WINDOWS_SETUP.md`).
- Tidak butuh internet; semua font, gambar, dan soal ada di folder.

## Alur di hari-H
1. Guru: jalankan `START_QUESTORA.bat`. Catat alamat `Untuk siswa : http://...`.
2. Guru: buka **Dasbor Guru** → pilih jenis sesi → **Buat Room**. Tampil **kode 6 karakter** dan alamat (tombol *Salin*). Tulis alamat + kode di papan tulis.
3. Siswa: buka alamat di peramban (Chrome/Edge/Safari), pilih **Gabung Room**, isi **nama panggilan** (bukan nama lengkap) dan kode. Tombol **Cek koneksi** menunjukkan apakah server terjangkau.
4. Guru melihat daftar siswa (hijau = siap, pudar = terputus). Nama kembar otomatis diberi angka ("Rani 2").
5. Guru menekan **Mulai** → sesi terbuka otomatis di perangkat siswa.
6. Pantau tab **Hasil**, **Statistik**, **Ringkasan & Ekspor**. Siswa yang terlambat bisa bergabung dan menekan *Ikut sesi sekarang*.
7. Akhiri sesi → **Unduh CSV** → baru tutup server.

## Indikator koneksi
- Bilah atas: **Terhubung** (hijau) / **Terputus** (merah berkedip) untuk siswa maupun guru.
- Jika koneksi siswa putus (Wi-Fi lemah, layar mati), guru melihatnya sebagai "terputus" dalam ±10 detik. Saat perangkat tersambung lagi, siswa **otomatis masuk kembali sebagai pemain yang sama** (tanpa nama ganda, skor tetap). Menyegarkan halaman juga aman. Jawaban pretest/posttest tersimpan di server per soal, jadi tidak hilang saat terputus.
- Jika guru terputus, siswa melihat peringatan "Guru sedang tidak terhubung". Dasbor guru memulihkan room secara otomatis setelah halaman dimuat ulang (token tersimpan di tab).
- Jika **server dimatikan/restart**, room hilang; siswa melihat pesan dan harus bergabung ulang dengan kode baru.

## Pesan galat yang mungkin dilihat siswa
| Pesan | Arti |
|---|---|
| Server tidak terjangkau | Wi-Fi beda / firewall / alamat salah |
| Kode room tidak ditemukan | Kode salah atau room sudah ditutup |
| Isi nama panggilan dulu | Nama kosong |
| Room penuh (maksimal 60) | Batas 60 pemain (target 52) |
| Terlalu banyak percobaan | Pembatas kecepatan; tunggu semenit |

## Pengujian yang sudah dan belum dilakukan
| Jenis uji | Status |
|---|---|
| Otomatis, banyak sesi peramban di satu mesin (guru + 3 siswa lewat alamat LAN mesin itu) | **Sudah** (lihat `docs/TESTING_REPORT.md`) |
| Otomatis, 1 guru + 60 klien Socket.IO + klien ke-61 ditolak | **Sudah** |
| Koneksi lewat antarmuka jaringan (bukan hanya localhost) | **Sudah** (alamat 192.0.2.x pada mesin uji) |
| **Perangkat nyata lewat Wi-Fi sekolah** (ponsel/tablet/laptop) | **BELUM** — tidak ada perangkat nyata di lingkungan pengembangan |
| Windows Firewall nyata | **BELUM** |
Karena itu lakukan **uji coba 15 menit dengan 2–3 ponsel** sehari sebelumnya (daftar uji di `WINDOWS_SETUP.md`).

## Cadangan bila Wi-Fi sekolah bermasalah
1. Hidupkan **hotspot ponsel guru**, hubungkan laptop guru dan siswa ke hotspot itu (batas perangkat hotspot biasanya 10–32; untuk 52 siswa bagi kelompok/gunakan router portabel).
2. Kelompokkan siswa (2–3 per perangkat): game tetap bisa dimainkan bergantian.
3. Tanpa jaringan sama sekali: siswa bisa memakai mode latihan di laptop guru (Main → pilih game), tanpa room.
