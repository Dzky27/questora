# KNOWN LIMITATIONS — QUESTORA ONLINE RELEASE

Dokumen ini mencatat secara jujur dan transparan batasan teknis pada rilis **QUESTORA Online Static + Local 2 Player Battle**:

1. **Penyimpanan Riwayat Bersifat Lokal per Perangkat (`localStorage`)**
   - Karena rilis online berjalan 100% sebagai static website gratis tanpa server database aktif, seluruh XP, koin, lencana, dan riwayat pertandingan (Solo maupun Local 2 Player VS) disimpan di browser perangkat masing-masing siswa.
   - Data di `localStorage` **tidak terkirim otomatis ke perangkat guru**. Guru dapat melihat skor langsung di layar hasil siswa atau menggunakan papan skor kelas manual selama kegiatan.

2. **Multiplayer Online Antar-Perangkat Ditunda (Fokus Local 2 Player 1 Perangkat)**
   - Sesuai prioritas rilis kegiatan besok, fitur **Local 2 Player VS** dirancang untuk **dua siswa yang bermain bersama pada satu perangkat** (HP, tablet, atau laptop) tanpa memerlukan koneksi Socket.IO maupun sinkronisasi antar-HP.
   - Fitur **Room Kelas Wi-Fi** (kode 6 karakter, pretest/posttest terpusat, ekspor CSV) tetap disimpan utuh di `backend-archive/server.js`, namun hanya aktif apabila dijalankan di jaringan lokal laptop guru menggunakan Node.js (`START_QUESTORA.bat`), tidak aktif pada hosting statis GitHub Pages / Cloudflare Pages.

3. **Kunci Jawaban Berada di Sisi Klien pada Mode Statis**
   - Agar pengecekan jawaban dan pembahasan dapat berjalan instan tanpa server backend, data kunci dan pembahasan (`js/answers_data.js`) dimuat di sisi browser. Untuk kegiatan latihan belajar dan kompetisi arcade di kelas 6 SD hal ini normal dan memastikan game 100% bebas gangguan server; namun untuk ujian resmi berintegritas tinggi di masa depan tetap disarankan menggunakan server penilai (`backend-archive/server.js`).

4. **Mekanik VS Menyesuaikan Kenyamanan Layar pada Tiap Game**
   - **Racing Battle** menggunakan mekanik **Split-Screen Simultan** (dua pemain menjawab dan membalap secara bersamaan).
   - **Quiz Battle, Puzzle Challenge, Treasure Hunt, Survival Battle, dan Tower Defense** menggunakan mekanik **Giliran (Turn-Based / Hotseat)** pada satu perangkat agar kanvas peta, papan geser 3×3, dan penempatan menara tetap berukuran besar, tidak sempit, dan tidak saling mengganggu sentuhan jari kedua siswa.

5. **Cakupan Mata Pelajaran**
   - Bank soal berisi **55 soal latihan terverifikasi** (30 Matematika + 25 Bahasa Indonesia). Belum terdapat soal IPAS karena belum ada dokumen sumber soal IPAS terverifikasi.

6. **Kebijakan Autoplay Audio Browser Mobile**
   - Browser Android/iOS memblokir suara sebelum ada sentuhan pertama pengguna. Efek suara 8-bit QUESTORA otomatis aktif segera setelah siswa menyentuh tombol pertama di layar dan memiliki pengaman fallback apabila WebAudio tidak didukung perangkat.
