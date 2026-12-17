# QUESTORA di Windows — panduan pemasangan

> **Status pengujian jujur:** skrip `.bat` dan perintah firewall di bawah **belum dijalankan di Windows sungguhan** (lingkungan pengembangan hanya Linux). Server Node.js-nya sudah diuji lengkap di Linux (port, API, Socket.IO, shutdown). Gunakan **Daftar uji Windows** di bagian akhir untuk memastikan di laptop guru sebelum hari-H.

## 1. Pasang Node.js (sekali)
1. Buka https://nodejs.org → unduh versi **LTS** → pasang dengan pilihan bawaan.
2. Buka *Command Prompt*, ketik `node -v`. Harus muncul angka versi (16 atau lebih baru).

## 2. Jalankan QUESTORA
1. Ekstrak `QUESTORA.zip` ke folder biasa (mis. `C:\QUESTORA` atau Desktop). Jangan jalankan dari dalam ZIP.
2. Klik dua kali **`START_QUESTORA.bat`**.
3. Jendela hitam menampilkan:
   - `Di komputer ini : http://localhost:8000`
   - `Untuk siswa : http://192.168.x.x:8000` ← alamat ini dipakai siswa.
4. Peramban terbuka otomatis. **Biarkan jendela hitam tetap terbuka**; menutupnya menghentikan server (atau tekan `Ctrl+C`).

Yang dilakukan skrip: memeriksa Node.js (pesan jelas bila belum ada), memeriksa folder `node_modules` (komponen sudah disertakan; bila hilang mencoba `npm install`), menjalankan `node server.js --open`. Bila **port 8000 terpakai**, server otomatis memakai port 8001, 8002, ... (sampai 8010) dan menampilkan alamat yang benar — pakai alamat yang tertulis di jendela, bukan yang kamu ingat.

## 3. Windows Firewall (penyebab nomor satu siswa tidak bisa masuk)
Saat pertama kali Node.js berjalan, Windows menampilkan kotak *"Windows Defender Firewall has blocked some features of Node.js"*. **Centang "Private networks" lalu klik "Allow access".** (Jangan centang Public bila bukan perlu.)

Jika kotaknya tidak muncul/sudah tertutup:
- **Cara mudah:** klik kanan **`ALLOW_FIREWALL.bat`** → *Run as administrator*. Skrip ini menambah dua aturan masuk (hanya profil **Private**): program `node.exe`, dan TCP port 8000–8010. Untuk membatalkan: `REMOVE_FIREWALL.bat`.
- **Cara manual:** Start → ketik "Windows Defender Firewall" → *Allow an app through firewall* → *Change settings* → *Allow another app* → pilih `node.exe` (biasanya `C:\Program Files\nodejs\node.exe`) → centang **Private**.
- **Pastikan Wi-Fi bertipe Private:** Settings → Network & Internet → Wi-Fi → klik nama jaringan → *Network profile type* = **Private**. Jaringan bertipe *Public* tetap memblokir siswa walau aturan sudah ada.

## 4. Masalah umum
| Gejala | Penyebab / solusi |
|---|---|
| "Node.js belum terpasang" | Pasang Node.js LTS (langkah 1) lalu jalankan ulang. |
| Pesan "Port 8000 sedang dipakai... mencoba port 8001" | Normal. Pakai alamat yang ditampilkan. Penyebab: program lain / QUESTORA lama masih terbuka. |
| Siswa: "Server tidak terjangkau" | Firewall (langkah 3), Wi-Fi beda jaringan, atau alamat salah. Lihat `LAN_WORKSHOP_GUIDE.md`. |
| Alamat siswa tidak muncul | Laptop belum terhubung ke Wi-Fi/hotspot. Hubungkan lalu mulai ulang server. |
| Muncul beberapa alamat | Pilih yang bertanda `<- gunakan alamat ini` (biasanya 192.168.x.x atau 10.x.x.x). Alamat "adapter virtual" (VirtualBox/WSL/VPN) biasanya bukan Wi-Fi. |
| `npm install` gagal | Butuh internet. Atau salin ulang folder QUESTORA lengkap (termasuk `node_modules`). |
| Antivirus memblokir | Tambahkan folder QUESTORA sebagai pengecualian, atau izinkan `node.exe`. |

## 5. Menghentikan server
Tutup jendela hitam, atau tekan `Ctrl+C` di dalamnya (server berhenti dengan bersih). **Ekspor hasil dari Dasbor Guru dulu** — data kelas hanya ada di memori server dan hilang saat server berhenti.

## 6. Daftar uji Windows (lakukan 1 hari sebelum kegiatan, ±15 menit)
- [ ] `node -v` menampilkan versi ≥ 16.
- [ ] `START_QUESTORA.bat` terbuka tanpa error dan peramban muncul.
- [ ] Jendela menampilkan alamat `http://192.168...` (atau 10.x) untuk siswa.
- [ ] Dari **ponsel** di Wi-Fi yang sama, buka alamat itu → halaman QUESTORA tampil (jika gagal: langkah 3).
- [ ] Guru: Dasbor Guru → Buat Room; ponsel: Gabung Room dengan kode → muncul di daftar pemain guru.
- [ ] Mulai sesi dari guru → game terbuka di ponsel.
- [ ] Unduh CSV dari tab Ringkasan & Ekspor dan buka di Excel.
- [ ] Tutup jendela hitam → server berhenti; jalankan lagi → normal.
- [ ] Jika port 8000 sengaja dipakai program lain: server pindah ke 8001 dan alamat baru tampil.
Catat hasilnya; bila ada yang gagal kirimkan pesan error/foto layar jendela hitam.
