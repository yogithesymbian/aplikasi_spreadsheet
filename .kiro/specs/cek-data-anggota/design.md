# Design Document — Cek Anggota Online

Status: Draft v1  
Depends on: `requirements.md`

## 1. Keputusan utama

Frontend menggunakan HTML, CSS, dan JavaScript vanilla dalam `dist/`. Data berada di Google Sheet milik admin. Google Apps Script bertindak sebagai read-only lookup API berdasarkan nama, ID anggota, atau kombinasi keduanya dan, bila diperlukan, worker sinkronisasi Excel.

```text
Pengunjung (HP/PC)
        │ nama / ID exact-match
        ▼
ChatGPT Site / dist ───────► Apps Script Web App
                                  │
                                  ├── baca: Sheet Anggota
                                  ├── tulis: Sync_Log
                                  └── trigger opsional
                                         │
                                         ▼
                                  Excel di Google Drive
```

Alasan pemisahan ini:

- `dist/` tetap kecil dan mudah dipublikasikan seperti Lolos Upload.
- Admin mengedit data tanpa redeploy.
- Browser tidak menerima database lengkap.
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
├── .openai/hosting.json       # dibuat ketika ChatGPT Site diregistrasi
├── apps-script/
│   ├── Code.gs                # lookup API
│   ├── Sync.gs                # opsional: impor Excel
│   ├── Validation.gs
│   ├── appsscript.json
│   └── README.md
├── docs/
│   └── google-drive-excel-sync.md
├── dist/
│   ├── index.html
│   ├── styles.css
│   ├── app.js
│   └── config.js              # endpoint publik, tanpa secret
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

MVP dapat memakai request GET agar kompatibel dengan Apps Script Web App:

```text
/exec?method=name&name=<encoded-name>
/exec?method=id&memberId=<encoded-id>
/exec?method=name_and_id&name=<encoded-name>&memberId=<encoded-id>
```

Frontend hanya menampilkan dan mengirim metode yang diizinkan oleh `LOOKUP_POLICY`. Jangan menaruh API key atau credential di query maupun `config.js`.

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

Arah visual: **layanan administrasi yang bersih, tenang, dan kredibel**.

- Satu card pencarian dominan; tidak terasa seperti dashboard SaaS.
- Latar hangat terang, tinta gelap, aksen hijau untuk hasil terdaftar.
- Tidak memakai stock photo, gradient aurora, glassmorphism, atau animasi dekoratif.
- Copy ringkas dan menggunakan bahasa sehari-hari Indonesia.

### Susunan halaman

1. Header: nama/logo organisasi dan tautan `Cara cek`.
2. Hero: headline, penjelasan satu kalimat, dan form pencarian.
3. Result panel yang muncul di lokasi form, tanpa pindah halaman.
4. Cara cek dalam tiga langkah.
5. Catatan data dan privasi.
6. Footer dengan kontak bantuan.

### Wireframe desktop

```text
┌──────────────────────────────────────────────────────┐
│ NAMA ORGANISASI                         Cara cek      │
├──────────────────────────────────────────────────────┤
│ CEK KEANGGOTAAN                                      │
│ Pastikan nama Anda sudah terdaftar.   ┌────────────┐ │
│                                       │ Nama | ID   │ │
│ Cari menggunakan nama atau ID sesuai  │ [_________] │ │
│ data pendaftaran.                     │ [Cek status]│ │
│                                       └────────────┘ │
├──────────────────────────────────────────────────────┤
│ CARA CEK        01 Ketik nama  02 Periksa  03 Bantuan│
└──────────────────────────────────────────────────────┘
```

Mobile menjadi satu kolom: eyebrow → H1 → penjelasan → pilihan metode → input → CTA → result. Pada `NAME_AND_ID`, pilihan metode disembunyikan dan kedua input langsung ditampilkan.

### Copy awal

- Eyebrow: `CEK KEANGGOTAAN`
- H1: `Pastikan nama Anda sudah terdaftar.`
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

### Token visual awal

| Token | Nilai | Peran |
|---|---:|---|
| `--ink` | `#17211B` | Teks utama |
| `--paper` | `#F5F4EF` | Background |
| `--surface` | `#FFFFFF` | Card |
| `--muted` | `#657068` | Teks sekunder |
| `--line` | `#D9DED9` | Border |
| `--brand` | `#195C3D` | Tombol/fokus |
| `--success` | `#177245` | Terdaftar |
| `--danger` | `#B42318` | Error |

Font awal memakai system stack agar tidak menambah request eksternal. Container maksimal 1120 px, radius card 16 px, kontrol minimum 48 px.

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
| Seluruh daftar terunduh | Tidak ada JSON database di `dist`; endpoint hanya exact-match |
| Credential Google bocor | Akses Drive hanya dari Apps Script sebagai deployer; tidak pernah dikirim ke browser |
| Enumerasi nama | Exact-match, tanpa autocomplete/listing; throttle UI; gunakan `ID_ONLY` atau `NAME_AND_ID` untuk production sensitif |
| ID terlihat di layar/log | Masking default pada respons; jangan log ID lengkap |
| Formula/HTML berbahaya | Semua output dirender dengan `textContent`; data tidak dieksekusi |
| Data rusak saat impor | Staging, validasi penuh, lock, lalu replace; last-known-good dipertahankan |
| Log membocorkan PII | Jangan log query mentah; redaksi/hash bila diperlukan |
| Endpoint disalahgunakan | Batasi panjang/metode/shape respons; monitoring kuota; pindahkan ke backend lebih kuat bila trafik tinggi |

Penting: URL Apps Script bersifat publik agar pengunjung tanpa login dapat mengecek. URL tersebut bukan secret. Security bergantung pada respons minimal dan tidak adanya operasi tulis publik, bukan menyembunyikan URL.

## 8. Deployment

### Demo

- Buat `dist/` buildless.
- Gunakan adapter data dummy yang eksplisit bertanda `Mode demo`.
- Daftarkan ChatGPT Site baru dan simpan `project_id` di `.openai/hosting.json`.
- Publish private terlebih dahulu untuk review.

### Production

- Deploy Apps Script sebagai Web App, execute as pemilik akun, akses publik yang sesuai.
- Isi URL `/exec` pada konfigurasi frontend.
- Pastikan tidak ada ID/secret sensitif di bundle.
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
