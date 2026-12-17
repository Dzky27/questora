# Panduan Guru — Dasbor QUESTORA

## Membuat sesi
1. Menu **Guru** → tab **Sesi**.
2. Pilih **Jenis sesi**:
   - **Game** — siswa bermain salah satu dari 6 game. Pilih game, mata pelajaran, dan (opsional) **batas soal** (5/10/15/20 soal). Dengan batas soal, game berhenti setelah siswa menjawab sejumlah itu; skor dihitung sederhana (100 poin per jawaban benar).
   - **Pretest / Posttest** — tes tertulis di layar: soal sama dan urutan sama untuk semua siswa, **jawaban dinilai server**, tidak ada pembahasan selama tes. Pilih mata pelajaran, jumlah soal (10/15/20/30/semua), dan **Set soal** (Semua / Set A nomor ganjil / Set B nomor genap).
   - **Angket** — 5 pernyataan skala 1–4, anonim.
3. **Buat Room** → bagikan kode dan alamat (tombol Salin).
4. Satu room dipakai untuk semua sesi; siswa tidak perlu masuk ulang. Ubah pengaturan di panel kanan untuk sesi berikutnya lalu tekan **Mulai**.

## Alur kegiatan yang disarankan (sesuai proposal)
Pretest → sesi belajar Matematika (Game, mapel Matematika) → Posttest → sesi belajar Bahasa Indonesia (Game, mapel Bahasa Indonesia) → Angket.
**IPAS:** tidak ada sesi IPAS karena belum ada soal IPAS yang terverifikasi; QUESTORA tidak menyediakan soal IPAS buatan sendiri.

## Memantau
- **Sesi:** jumlah pemain / siap / online / terputus; selama pretest/posttest tampil progres tiap siswa (mis. "7/15 dijawab ✔ = selesai").
- **Hasil:** tabel per sesi (benar/total, akurasi, skor), serta **Pretest vs Posttest** per siswa dan rata-rata.
- **Statistik:** akurasi kelas, per siswa, per mata pelajaran, dan 10 soal tersulit (dari jawaban game/latihan).
- **Bank Soal:** matikan soal tertentu; lihat soal asli, kunci, dan pembahasan (butuh room aktif).
- **Ringkasan & Ekspor:** ringkasan sesi, hasil angket, tombol **Unduh CSV / JSON** (hanya nama panggilan).

## Tombol penting
**Mulai** (peringatan bila ada siswa belum siap), **Akhiri Sesi** (pretest/posttest yang belum selesai dinilai dari jawaban yang sudah masuk), **Tutup Room** (mengeluarkan semua siswa), **x** pada kartu siswa (keluarkan siswa).

## Hal yang perlu dipahami (batasan jujur)
- **Bukan pertandingan real-time:** tiap siswa bermain sendiri di perangkatnya. Yang serentak hanyalah peluncuran sesi.
- **Skor game** dilaporkan perangkat siswa. Server membatasinya: jumlah benar/total tidak boleh melebihi jawaban yang benar-benar dicek server, skor dibatasi batas wajar, satu hasil per siswa per sesi. Label "disesuaikan" muncul bila server mengubah angka. **Pretest/posttest dinilai penuh oleh server.**
- **Selisih pretest–posttest bukan bukti peningkatan belajar.** Soal terbatas (55) dan memakai soal yang sama atau dua set yang tingkat kesulitannya tidak dijamin setara; tidak ada kelompok pembanding; jumlah siswa kecil. Pakai sebagai gambaran, bukan kesimpulan statistik.
- **Data hanya di memori server.** Unduh CSV sebelum menutup server. Tidak ada nama lengkap atau data pribadi yang disimpan; ingatkan siswa memakai nama panggilan.
- Soal adalah materi **latihan**, bukan soal resmi TKA.
- Angket memakai 5 pernyataan umum; bila proposal punya instrumen resmi, gunakan instrumen itu (QUESTORA hanya contoh).
