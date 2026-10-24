# Design Document — Cek Anggota Online

Status: v3 — security hardening and server-side proxy
Depends on: `requirements.md`

## 1. Keputusan utama

Frontend menggunakan HTML, CSS, dan JavaScript vanilla dalam `web/`. Build menghasilkan Worker ESM di `dist/server/index.js`. Worker melayani asset, menerapkan security headers, dan menjadi proxy same-origin menuju Google Apps Script. URL Apps Script berada dalam environment secret `GOOGLE_APPS_SCRIPT_URL`, bukan di browser.

```text
Pengunjung (HP/PC)
        │ GET /api/member (same-origin)
        ▼
ChatGPT Site Worker ───────► Apps Script Web App
        │ env secret              │
        │ security headers        │
        │ validasi/rate limit     │
                                  │
                                  ├── baca: Sheet Anggota
                                  ├── tulis: Sync_Log
                                  └── trigger opsional
                                         │
                                         ▼
                                  Excel di Google Drive
```

Alasan pemisahan ini:

- Source UI tetap kecil dan sederhana seperti Lolos Upload; build Worker tetap tanpa framework/dependency runtime.
- Admin mengedit data tanpa redeploy.
- Browser tidak menerima database lengkap.
- Browser tidak menerima URL upstream atau konfigurasi rahasia.
- Otorisasi Drive berjalan sebagai pemilik Apps Script, bukan pengunjung.

## 2. Mode operasi

### Mode A — Google Sheet sebagai master (direkomendasikan)

Excel diimpor satu kali ke Google Sheets. Admin selanjutnya mengedit sheet `Anggota`. Lookup selalu membaca versi terbaru. Ini paling sederhana, paling cepat, dan paling sedikit titik gagal.

### Mode B — Excel sebagai master

Admin tetap mengedit/mengganti `.xlsx` di Drive. Trigger Apps Script memeriksa perubahan setiap 5–15 menit, mengonversi/mengimpor ke `Import_Staging`, memvalidasi, lalu menyalin hasil valid ke `Anggota`.

Mode B bukan real-time. Jangan pernah mengosongkan `Anggota` sebelum staging dinyatakan valid.

## 3. Struktur repository target

```text
yo_excel/
├── .kiro/specs/cek-data-anggota/
│   ├── requirements.md
│   ├── design.md
│   └── tasks.md
├── .openai/hosting.json       # identitas dan konfigurasi Worker Site
├── apps-script/
│   ├── Code.gs                # lookup API
│   ├── Sync.gs                # opsional: impor Excel
│   ├── Validation.gs
│   ├── appsscript.json
│   └── README.md
├── docs/
│   └── google-drive-excel-sync.md
├── web/                       # source frontend publik
│   ├── index.html
│   ├── styles.css
│   ├── app.mjs
│   ├── core.mjs
│   └── config.js              # hanya konfigurasi UI; tanpa URL upstream
├── worker/
│   └── index.template.js      # proxy, validasi, rate limit, security headers
├── scripts/
│   ├── build-site.mjs
│   └── validate-artifact.mjs
├── dist/                      # generated; jangan diedit manual
│   └── server/index.js
├── tests/
│   └── normalization.test.mjs
└── README.md
```

## 4. Kontrak frontend

### State

```text
idle → validating → loading → found
                         ├── not-found
                         └── error
```

Setiap pencarian baru membatalkan atau mengabaikan respons request lama. Tombol dinonaktifkan selama request aktif. Timeout awal: 10 detik.

### Request

Browser memakai request GET same-origin:

```text
/api/member?method=name&name=<encoded-name>
/api/member?method=id&memberId=<encoded-id>
/api/member?method=name_and_id&name=<encoded-name>&memberId=<encoded-id>
```

Worker meneruskan request valid ke Apps Script. Frontend hanya menampilkan dan mengirim metode yang diizinkan oleh `LOOKUP_POLICY`. Jangan menaruh URL upstream, API key, atau credential di query maupun `config.js`.

### Response

Frontend hanya percaya pada bentuk respons yang didefinisikan di requirements. Field asing diabaikan. `displayName` selalu dirender sebagai text, bukan `innerHTML`.

### Normalisasi bersama

Frontend dan backend memakai aturan yang sama:

1. Unicode normalize `NFKC`.
2. Trim awal/akhir.
3. Ubah rangkaian whitespace menjadi satu spasi.
4. Lowercase menggunakan aturan locale yang konsisten.

Backend adalah sumber kebenaran. Frontend menormalisasi hanya untuk pengalaman pengguna.

### Normalisasi ID anggota

1. Perlakukan sebagai string.
2. Trim whitespace.
3. Ubah ke uppercase untuk pembandingan.
4. Validasi dengan pola konfigurasi, bukan pola hard-coded di beberapa tempat.
5. Exact-match terhadap `id_anggota`; nol di depan harus dipertahankan.

## 5. Desain UI

Arah visual: **high-contrast digital authority** — mengambil energi visual situs CrowdStrike, lalu menyederhanakannya untuk satu tugas administratif.

- Hero gelap dengan headline sans-serif besar, padat, dan tegas.
- Merah terang dipakai sebagai warna aksi, indikator aktif, dan detail grafis—bukan sebagai warna seluruh halaman.
- Section berganti antara hitam/charcoal dan putih/abu sangat terang untuk menciptakan ritme kuat.
- Form pencarian berupa panel putih yang presisi dan terasa seperti alat operasional, bukan kartu SaaS generik.
- Copy tetap ringkas dan menggunakan bahasa sehari-hari Indonesia.
- Tidak memakai stock photo keamanan, manusia berjaket hoodie, gradient aurora, glassmorphism, atau animasi dekoratif.

### 5.1 Audit referensi

Referensi: [CrowdStrike homepage](https://www.crowdstrike.com/en-us/), diaudit 24 Oktober 2026.

Karakter yang diadaptasi:

- kontras hitam/putih yang sangat tinggi;
- headline display grotesk berukuran besar dengan line-height rapat;
- merah utama `#EC0000` dan hover merah gelap sekitar `#D30000`;
- CTA solid dengan radius moderat sekitar 8px;
- label uppercase kecil, nomor section, garis tipis, dan ruang kosong yang tegas;
- perpindahan section gelap ke surface terang;
- layout desktop lebar dengan alignment grid yang disiplin.

Hal yang tidak diadaptasi:

- logo, ikon, proprietary typeface, imagery, background hero, copy, atau aset CrowdStrike;
- mega-menu, alert bar pemasaran, carousel, pricing table, customer logos, dan testimonial;
- terminologi cybersecurity atau kesan bahwa aplikasi berafiliasi dengan CrowdStrike.

Hasil harus terasa terinspirasi oleh keberanian dan ketegasan visualnya, tetapi tetap menjadi identitas mandiri untuk layanan anggota.

### 5.2 Susunan halaman

1. **Utility bar opsional** — strip merah tipis untuk status data, misalnya `DATA DIPERBARUI BERKALA`; jangan dipakai untuk promosi.
2. **Header gelap** — wordmark organisasi, tautan `Cara cek`, dan indikator `Pencarian online`; tanpa mega-menu.
3. **Hero gelap** — headline besar di kiri, lookup panel putih di kanan. Form tetap terlihat tanpa scroll pada desktop umum.
4. **Result panel** — muncul di dalam lookup panel, tanpa pindah halaman dan tanpa menggeser hero secara berlebihan.
5. **Proof strip** — tiga fakta bernomor: exact-match, database tidak ditampilkan, akses HP/PC.
6. **Cara cek** — section terang dengan tiga langkah dalam grid editorial, bukan tiga kartu identik yang mengambang.
7. **Bantuan** — section merah atau charcoal untuk penjelasan ketika data tidak ditemukan.
8. **Footer gelap** — nama organisasi, kontak bantuan, dan status layanan.

### 5.3 Wireframe desktop

```text
┌──────────────────────────────────────────────────────────────┐
│ ▬ DATA DIPERBARUI BERKALA                                   │ red utility bar
├──────────────────────────────────────────────────────────────┤
│ [MARK] NAMA ORGANISASI        Cara cek       ● ONLINE       │ black header
├──────────────────────────────────────────────────────────────┤
│ CEK KEANGGOTAAN                                             │
│ PASTIKAN DATA ANDA           ┌────────────────────────────┐ │
│ SUDAH TERDAFTAR.             │  CARI DATA ANGGOTA         │ │
│                              │  [Nama lengkap | ID]       │ │
│ Cari dengan nama atau ID.    │  [____________________]    │ │
│ Data lengkap tidak dibuka.   │  [ CEK STATUS  → ]         │ │
│                              └────────────────────────────┘ │
│       subtle red data-grid / diagonal line decoration       │
├──────────────────────────────────────────────────────────────┤
│ 01 EXACT MATCH      02 DATA TETAP TERTUTUP      03 HP / PC  │
├──────────────────────────────────────────────────────────────┤
│ CARA CEK                                                     │ light section
│ 01 Pilih metode   ───  02 Masukkan data  ───  03 Hasil      │
├──────────────────────────────────────────────────────────────┤
│ DATA TIDAK DITEMUKAN?        Periksa ejaan / hubungi admin. │ red/charcoal CTA
└──────────────────────────────────────────────────────────────┘
```

Mobile menjadi satu kolom: utility bar → header → eyebrow → H1 → penjelasan → lookup panel → proof strip → cara cek → bantuan. Headline tidak boleh mengambil seluruh layar; input dan CTA harus terlihat atau tercapai dengan satu scroll pendek. Pada `NAME_AND_ID`, pilihan metode disembunyikan dan kedua input langsung ditampilkan.

### 5.4 Copy awal

- Utility bar: `DATA ANGGOTA DIPERBARUI BERKALA`
- Eyebrow: `CEK KEANGGOTAAN / ONLINE`
- H1: `Pastikan data Anda sudah terdaftar.`
- Lead: `Masukkan nama lengkap atau ID anggota sesuai data pendaftaran.`
- Pilihan metode: `Nama lengkap` / `ID anggota`
- Label input: `Nama lengkap`
- Placeholder: `Contoh: Siti Rahmawati`
- Label ID: `ID anggota`
- Placeholder ID: `Contoh: AGT-000123`
- CTA: `Cek status`
- Loading: `Sedang memeriksa data…`
- Found: `TERDAFTAR`
- Not found: `Data tidak ditemukan`
- Disclaimer: `Periksa kembali ejaan nama. Jika data seharusnya sudah terdaftar, hubungi admin.`

### 5.5 Token visual

| Token | Nilai | Peran |
|---|---:|---|
| `--black` | `#080808` | Hero, header, footer |
| `--ink` | `#181818` | Teks pada surface terang |
| `--paper` | `#F8F8F8` | Background section terang |
| `--surface` | `#FFFFFF` | Card |
| `--muted-light` | `#A8A8A8` | Teks sekunder pada background gelap |
| `--muted-dark` | `#646464` | Teks sekunder pada surface terang |
| `--line-dark` | `#303030` | Divider pada section gelap |
| `--line-light` | `#D8D8D8` | Border pada section terang |
| `--brand` | `#EC0000` | CTA, active state, detail grafis |
| `--brand-hover` | `#D30000` | Hover/pressed CTA |
| `--success` | `#16834A` | Status terdaftar; tetap semantik, bukan merah |
| `--warning` | `#A45B00` | Data tidak ditemukan |
| `--danger` | `#C62828` | Error sistem/validasi |
| `--focus` | `#4D7CFE` | Focus ring yang kontras pada merah/hitam/putih |

### 5.6 Tipografi

- Jangan memakai atau mengunduh `neueHaasGroteskDisplayPro` maupun `crowdstrikeSharpSans` milik referensi.
- Gunakan system sans/grotesk yang legal dan cepat: `Arial`, `Helvetica Neue`, `Inter` bila sudah disediakan, lalu `sans-serif`.
- H1 desktop: `clamp(3.5rem, 7.2vw, 7rem)`, weight 750–850, line-height 0.92–0.98, tracking `-0.055em`.
- H1 mobile: `clamp(2.7rem, 14vw, 4.5rem)` dengan maksimal 4 baris.
- Body besar: 18–22px; body biasa: 16px; label uppercase: 11–13px dengan tracking 0.10–0.14em.
- Gunakan uppercase untuk eyebrow, status, dan CTA pendek—bukan untuk paragraf panjang.
- Angka ID memakai tabular numerals.

### 5.7 Layout dan bentuk

- Container maksimum 1280px; gutter desktop 40px, tablet 24px, mobile 16px.
- Hero desktop minimal 680px tetapi lookup form harus berada pada first viewport dengan tinggi laptop 768px.
- Grid desktop 12 kolom: copy 7 kolom, lookup 5 kolom; gap 32–56px.
- Tombol utama: merah solid, tinggi minimum 52px, radius 8px, teks putih bold, ikon panah sederhana.
- Lookup panel: putih, radius 8–12px, border terang; shadow sangat tipis atau tanpa shadow.
- Card informasi lain tidak boleh semuanya melayang. Utamakan garis, alignment, dan blok warna penuh.
- Detail dekoratif berupa garis diagonal, node, atau grid data abstrak buatan CSS/SVG sendiri dengan opacity rendah. Jangan memakai ilustrasi/asset CrowdStrike.
- Tidak menggunakan pill untuk container besar; pill hanya boleh untuk status kecil seperti `ONLINE`.

### 5.8 State dan motion

- Hover CTA: `#D30000`, gerak panah maksimum 3px, durasi 160–200ms.
- Focus ring harus terlihat pada background merah, hitam, dan putih.
- Loading tidak memakai progress palsu; gunakan label `SEDANG MEMERIKSA…` dan indikator sederhana.
- Found menggunakan hijau semantik dalam panel terang dengan border hijau; merah tetap hanya brand/action.
- Not-found menggunakan amber/neutral agar tidak terlihat seperti kegagalan sistem.
- Error sistem menggunakan merah gelap dan ikon/pernyataan yang berbeda dari brand CTA.
- Seluruh transform/transisi non-esensial dimatikan pada `prefers-reduced-motion`.

### 5.9 Acceptance visual

- Dalam 5 detik, pengguna memahami bahwa halaman digunakan untuk mengecek keanggotaan.
- Input dan CTA tampak tanpa scroll pada desktop 1366×768.
- Pada viewport 360×800, CTA dapat dicapai dengan maksimal satu scroll pendek.
- Merah tidak digunakan untuk status sukses.
- Tidak ada logo, gambar, font, atau copy CrowdStrike dalam build.
- Screenshot berdampingan boleh menunjukkan keluarga visual yang serupa, tetapi struktur dan identitas produk tetap jelas berbeda.

## 6. Backend Apps Script

### Properti konfigurasi

Simpan di Script Properties, bukan source frontend:

- `SPREADSHEET_ID`
- `ACTIVE_SHEET_NAME=Anggota`
- `LOOKUP_POLICY=NAME_ONLY|ID_ONLY|NAME_OR_ID|NAME_AND_ID`
- `MEMBER_ID_PATTERN` (contoh: pola untuk `AGT-000123`)
- `SOURCE_XLSX_FILE_ID` (hanya Mode B)
- `LAST_SOURCE_UPDATED` atau checksum (hanya Mode B)

### Alur lookup

1. Validasi `method`, parameter, panjang maksimal, dan kesesuaiannya dengan `LOOKUP_POLICY`.
2. Normalisasi nama dan/atau ID.
3. Ambil hanya kolom yang dibutuhkan dari `Anggota`.
4. Abaikan status selain `AKTIF`.
5. Temukan exact-match berdasarkan nama, ID, atau kedua field pada baris yang sama.
6. Bila `NAME_ONLY` menemukan nama duplikat, kembalikan status generik yang meminta ID tanpa menampilkan kandidat.
7. Kembalikan satu hasil minimal atau not-found; ID disamarkan secara default.
8. Terapkan `CacheService` singkat untuk mengurangi pembacaan berulang, tetapi invalidasikan/versikan cache saat sinkronisasi.

Untuk dataset kecil, scan array sudah cukup. Untuk dataset besar, buat sheet indeks `normalized_name → row/id` atau cache map; keputusan ini diambil setelah ukuran data diketahui.

### Alur sinkronisasi Mode B

```text
trigger waktu
  → periksa modifiedTime file XLSX
  → tidak berubah: selesai
  → berubah: konversi/import ke temporary spreadsheet
  → baca sheet pertama
  → normalisasi header + validasi semua baris
  → duplikat/error: log gagal, data aktif tetap
  → valid: replace isi Anggota dalam lock
  → update version/modifiedTime
  → log sukses + bersihkan temporary file
```

Gunakan `LockService` agar dua trigger tidak menimpa data secara bersamaan. Penghapusan file temporary hanya dilakukan setelah ID target tervalidasi.

## 7. Privasi dan threat model ringkas

| Risiko | Mitigasi MVP |
|---|---|
| Seluruh daftar terunduh | Tidak ada JSON database di asset browser; endpoint hanya exact-match |
| Credential Google bocor | Akses Drive hanya dari Apps Script sebagai deployer; tidak pernah dikirim ke browser |
| Enumerasi nama | Exact-match, tanpa autocomplete/listing; throttle UI; gunakan `ID_ONLY` atau `NAME_AND_ID` untuk production sensitif |
| ID terlihat di layar/log | Masking default pada respons; jangan log ID lengkap |
| Formula/HTML berbahaya | Semua output dirender dengan `textContent`; data tidak dieksekusi |
| Data rusak saat impor | Staging, validasi penuh, lock, lalu replace; last-known-good dipertahankan |
| Log membocorkan PII | Jangan log query mentah; redaksi/hash bila diperlukan |
| Endpoint disalahgunakan | Proxy memvalidasi request, menolak browser cross-site, memberi soft rate limit dan timeout; gunakan WAF/rate limiter terdistribusi bila trafik tinggi |
| URL Apps Script disalin | Simpan sebagai environment secret Worker; browser hanya mengetahui `/api/member` |
| Site di-iframe/phishing overlay | CSP `frame-ancestors 'none'` dan `X-Frame-Options: DENY` |
| Script/asset tak diizinkan | CSP same-origin, `nosniff`, tanpa source map production |
| Source UI disalin | Terima bahwa HTML/CSS/JS browser bersifat publik; rahasia dan kontrol otorisasi harus tetap server-side, didukung lisensi/hak cipta |

Penting: menyembunyikan URL upstream mengurangi penyalahgunaan langsung, tetapi bukan pengganti kontrol akses. Apps Script tetap wajib read-only, exact-match, dan mengembalikan respons minimal. Pemblokiran klik kanan, shortcut keyboard, atau DevTools sengaja tidak diterapkan karena mudah dilewati dan mengganggu pengguna keyboard/screen reader.

## 8. Deployment

### Demo

- Simpan source UI sederhana di `web/` dan build Worker ke `dist/server/index.js`.
- Gunakan adapter data dummy yang eksplisit bertanda `Mode demo`.
- Daftarkan ChatGPT Site baru dan simpan `project_id` di `.openai/hosting.json`.
- Publish private terlebih dahulu untuk review.

### Production

- Deploy Apps Script sebagai Web App, execute as pemilik akun, akses publik yang sesuai.
- Simpan URL `/exec` sebagai environment secret `GOOGLE_APPS_SCRIPT_URL` pada hosting Site.
- Pastikan browser config hanya menunjuk `/api/member` dan tidak ada URL upstream/secret sensitif di bundle.
- Uji dari browser incognito dan perangkat mobile.
- Publish Site dan hubungkan custom domain bila sudah dipilih.

## 9. Testing

### Unit

- Normalisasi kapitalisasi, whitespace, Unicode, tanda hubung, dan apostrof.
- Validasi input pendek/panjang.
- Mapping response dan penolakan response malformed.

### Integration

- Found/not-found melalui nama, ID, dan kombinasi; inactive, duplicate, timeout, 4xx/5xx, offline.
- Perubahan Sheet terbaca tanpa rebuild.
- Import Excel valid memperbarui data.
- Import invalid mempertahankan last-known-good.

### Manual/accessibility

- Android/iOS/desktop; keyboard-only; screen reader smoke test.
- Fokus berpindah ke result heading setelah respons.
- Reduced motion, zoom 200%, viewport 320 px.
- Network panel memastikan tidak ada download daftar anggota.

## 10. Batasan yang diterima

- Apps Script memiliki kuota dan bukan backend untuk trafik besar.
- Mode Excel near-real-time, bukan realtime.
- `NAME_ONLY` rentan tebakan/enumerasi dan kemungkinan nama kembar; `ID_ONLY` atau `NAME_AND_ID` disarankan untuk data sensitif.
- Bila trafik, sensitivitas, atau kontrol akses meningkat, backend perlu dimigrasikan ke Worker/database dengan rate limiting server-side.
