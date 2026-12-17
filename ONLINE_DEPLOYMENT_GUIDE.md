# PANDUAN DEPLOYMENT ONLINE GRATIS — QUESTORA

Seluruh file di dalam folder `QUESTORA-ONLINE/` (dan `QUESTORA-ONLINE-READY.zip`) sudah berbentuk **100% Static Website** murni dengan path relatif.
- **Gratis 100%**
- **Tanpa kartu kredit**
- **Tanpa server Node.js / Render / Bonto**
- **Tidak akan pernah sleep / cold-start saat dibuka 50+ siswa bersamaan di kelas**

Pilih **salah satu** dari dua cara gratis di bawah ini (hanya butuh 2–3 menit):

---

## OPSI 1 (TARGET UTAMA): GitHub Pages

### Cara A — Upload via Browser GitHub (Tanpa Command Line)
1. Masuk ke [https://github.com/new](https://github.com/new).
2. Isi **Repository name**: `questora` → pilih **Public** → klik **Create repository**.
3. Klik tautan **uploading an existing file** (atau tombol *Add file → Upload files*).
4. Buka folder `QUESTORA-ONLINE` di komputer Anda, blok seluruh isinya (`index.html`, `css`, `js`, `data`, `assets`, `.nojekyll`, dll.), lalu tarik (*drag & drop*) ke halaman GitHub. *(Catatan: jika folder terlalu banyak untuk drag browser sekaligus, gunakan Cara B dengan Git di bawah yang jauh lebih cepat).*
5. Klik **Commit changes**.
6. Buka tab **Settings** → menu kiri **Pages**:
   - Pada bagian **Build and deployment → Source**, pilih **Deploy from a branch**.
   - Pilih branch **`main`** (atau `master`) dan folder **`/ (root)`**, lalu klik **Save**.
7. Tunggu sekitar **1 menit**, refresh halaman *Settings → Pages*, maka URL publik siap dibagikan ke siswa:
   ```text
   https://<username-github-anda>.github.io/questora/
   ```

### Cara B — Push Cepat Menggunakan Git di Terminal Windows (Direkomendasikan)
Buka PowerShell / Terminal di dalam folder `QUESTORA-ONLINE`, lalu jalankan:
```powershell
cd "C:\ZaxVoldigoad CODE\QUESTORA\QUESTORA\QUESTORA-ONLINE"
git init -b main
git add .
git commit -m "QUESTORA Online Release + Local 2P Battle"
git branch -M main
git remote add origin https://github.com/<USERNAME_ANDA>/questora.git
git push -u origin main
```
*(Saat jendela login GitHub muncul, masuk dengan akun GitHub Anda).*
Setelah push selesai:
1. Buka repository Anda di GitHub → **Settings** → **Pages**.
2. Pilih **Source: GitHub Actions** (workflow `.github/workflows/deploy.yml` sudah disediakan otomatis!) atau pilih **Deploy from a branch (`main` / `root`)**.
3. Dalam ~45 detik website langsung aktif di:
   `https://<USERNAME_ANDA>.github.io/questora/`

---

## OPSI 2 (ALTERNATIF TERCEPAT — 60 DETIK): Cloudflare Pages (Drag & Drop ZIP)

Sangat cocok bila Anda ingin langsung mendapatkan link publik dalam 1 menit tanpa setting Git:

1. Masuk atau daftar gratis (tanpa kartu kredit) di [https://dash.cloudflare.com/](https://dash.cloudflare.com/).
2. Di menu kiri klik **Workers & Pages** → klik tombol **Create**.
3. Pilih tab **Pages** → klik **Upload assets** (*Direct Upload*).
4. Ketik nama proyek, misalnya: `questora-sd6` → klik **Create project**.
5. Tarik dan lepas file **`QUESTORA-ONLINE-READY.zip`** (atau folder `QUESTORA-ONLINE`).
6. Klik **Deploy site**.
7. Selesai! Link publik langsung aktif seketika di:
   ```text
   https://questora-sd6.pages.dev
   ```

---

## Daftar Periksa Cepat Setelah URL Publik Aktif (1 Menit Sebelum Kelas)

1. Buka link publik di HP Android atau laptop.
2. Klik **Local 2 Player VS ⚔** → klik **Lewati Nama & Langsung Mulai ▶** → **Mulai Balapan VS ▶**.
3. Jawab 1 soal di panel kiri (Player 1) dan 1 soal di panel kanan (Player 2) untuk memastikan kedua mobil bergerak sesuai jawaban.
4. Bagikan link tersebut ke grup WhatsApp kelas / papan tulis!
