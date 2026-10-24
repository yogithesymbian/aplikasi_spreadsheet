# Panduan Koneksi Google Drive, Excel, dan Sinkronisasi

Panduan ini menjelaskan setup yang direncanakan untuk akun Google pribadi. Tidak ada password Google, OAuth token, atau credential yang perlu ditaruh di repository maupun frontend.

## Pilihan yang direkomendasikan

Gunakan **Google Sheet sebagai data utama**. Upload Excel satu kali, buka dengan Google Sheets, lalu simpan sebagai Google Sheet. Setelah itu admin menambah dan mengedit anggota langsung di Sheet tersebut.

Keuntungannya:

- perubahan langsung tersedia bagi API tanpa proses konversi terjadwal;
- lebih mudah divalidasi dan dipulihkan melalui version history;
- lebih sedikit kemungkinan sinkronisasi gagal;
- tetap berada di akun Google Drive pribadi.

Gunakan sinkronisasi `.xlsx` berkala hanya bila Excel benar-benar harus tetap menjadi master.

## A. Setup Google Sheet sebagai master

### 1. Siapkan file

1. Masuk ke akun Google pribadi yang akan menjadi pemilik aplikasi.
2. Upload file `.xlsx` ke Google Drive.
3. Buka file dengan Google Sheets.
4. Pilih `File → Save as Google Sheets`.
5. Ganti nama tab data menjadi `Anggota`.
6. Tambahkan tab `Import_Staging` dan `Sync_Log`.

Header baris pertama tab `Anggota`:

```text
id_anggota | nama | status | updated_at | catatan_internal
```

Aturan:

- `id_anggota` unik, tidak kosong, disimpan sebagai **Plain text**, dan mempertahankan angka nol di depan;
- `nama` berisi nama yang boleh ditampilkan ke pencari;
- `status` memakai `AKTIF` atau `NONAKTIF`;
- `updated_at` menggunakan tanggal/waktu ISO 8601;
- `catatan_internal` opsional dan tidak pernah dikirim ke website.

Jangan ubah sharing Sheet menjadi `Anyone with the link`. Sheet tetap private; Apps Script mendapat akses karena berjalan sebagai pemilik.

### 2. Buat Apps Script

1. Dari Sheet, buka `Extensions → Apps Script`.
2. Buat modul lookup, validasi, dan opsional sinkronisasi sesuai folder target `apps-script/` pada design spec.
3. Buka `Project Settings → Script Properties`.
4. Tambahkan `SPREADSHEET_ID`, `ACTIVE_SHEET_NAME=Anggota`, serta salah satu `LOOKUP_POLICY=NAME_ONLY`, `ID_ONLY`, `NAME_OR_ID`, atau `NAME_AND_ID`.
5. Tambahkan `MEMBER_ID_PATTERN` bila organisasi mempunyai format ID khusus.
6. Jangan pernah menyalin OAuth token ke source. Apps Script meminta izin Drive/Sheets kepada pemilik ketika fungsi pertama dijalankan.

ID spreadsheet berasal dari URL:

```text
https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit
```

ID ini disimpan di Script Properties, bukan `dist/config.js`.

### 3. Deploy lookup sebagai Web App

1. Klik `Deploy → New deployment`.
2. Pilih type `Web app`.
3. Set `Execute as` ke akun pemilik/deployer.
4. Pilih akses yang memungkinkan pengunjung target membuka aplikasi tanpa login. Untuk website publik, ini biasanya akses publik/anonymous bila tersedia pada jenis akun.
5. Authorize akses yang diminta.
6. Salin URL production yang berakhir `/exec`.
7. Simpan URL `/exec` sebagai endpoint publik frontend. URL endpoint boleh terlihat; credential dan Sheet tetap tidak boleh terlihat.

Google menjelaskan bahwa Web App memakai fungsi `doGet(e)` atau `doPost(e)`, dan identitas eksekusinya dapat ditetapkan sebagai deployer. Lihat dokumentasi resmi [Apps Script Web Apps](https://developers.google.com/apps-script/guides/web) dan [web app manifest](https://developers.google.com/apps-script/manifest/web-app-api-executable).

### 4. Uji

- Buka URL `/exec?method=name&name=Nama%20Dummy` dan `/exec?method=id&memberId=AGT-000001` di incognito sesuai lookup policy.
- Pastikan hasil hanya memuat satu nama cocok dan status.
- Pastikan ID pada respons/halaman disamarkan secara default.
- Bila memakai `NAME_AND_ID`, pastikan nama benar + ID milik orang lain tetap menghasilkan respons generik `Data tidak ditemukan`.
- Cari nama yang tidak ada; pastikan tidak ada suggestion/list.
- Ubah nama dummy di Sheet, tunggu cache singkat bila digunakan, lalu ulangi pencarian.
- Buka DevTools Network dan pastikan tidak ada respons berisi seluruh tabel.

## B. Jika Excel harus tetap menjadi master

Gunakan satu file `.xlsx` dengan ID tetap di Drive. Lebih aman mengedit file yang sama daripada mengunggah file dengan nama sama tetapi ID baru. Bila workflow mengharuskan replace file, admin juga harus memperbarui `SOURCE_XLSX_FILE_ID`.

### 1. Konfigurasi

Tambahkan Script Properties:

```text
SOURCE_XLSX_FILE_ID=<id file Excel>
SPREADSHEET_ID=<id Google Sheet tujuan>
ACTIVE_SHEET_NAME=Anggota
STAGING_SHEET_NAME=Import_Staging
LOOKUP_POLICY=NAME_ONLY|ID_ONLY|NAME_OR_ID|NAME_AND_ID
MEMBER_ID_PATTERN=<pola ID organisasi>
```

Aktifkan `Services → Drive API` pada Apps Script. Advanced Drive service memberi fitur Drive API tambahan dan perlu diaktifkan; lihat [Advanced Drive Service](https://developers.google.com/apps-script/advanced/drive).

### 2. Alur sinkronisasi aman

Implementasi `syncExcelToSheet()` harus:

1. Mengambil metadata `modifiedTime` file Excel.
2. Berhenti bila versi sama dengan sinkronisasi sukses terakhir.
3. Mengambil blob Excel dan mengimpornya sebagai spreadsheet sementara.
4. Membaca sheet pertama dan memetakan header secara case-insensitive.
5. Menulis hasil ke `Import_Staging`.
6. Memvalidasi required field, status, ID unik/format ID, nama normalisasi, dan jumlah baris wajar. Nama duplikat boleh dipertahankan hanya bila lookup policy dapat menyelesaikannya dengan ID tanpa respons ambigu.
7. Mengambil script lock.
8. Mengganti isi `Anggota` hanya jika seluruh validasi lulus.
9. Mencatat hasil ke `Sync_Log`.
10. Menghapus file sementara dan melepas lock pada blok `finally`.

Jika langkah 3–8 gagal, `Anggota` tidak boleh disentuh. Ini menjaga last-known-good.

### 3. Trigger otomatis

1. Buka menu `Triggers` di Apps Script.
2. Klik `Add Trigger`.
3. Pilih fungsi `syncExcelToSheet`.
4. Event source: `Time-driven`.
5. Pilih interval 5–15 menit sesuai kebutuhan dan kuota.
6. Simpan dan authorize.

Installable trigger berjalan menggunakan akun pembuat trigger dan dapat dijalankan berkala. Google mencatat waktu eksekusi dapat sedikit bergeser dan trigger tunduk pada kuota; lihat [Installable Triggers](https://developers.google.com/apps-script/guides/triggers/installable).

### 4. Operasional admin

Untuk menambah/edit data:

- Mode A: edit langsung tab `Anggota`; selesai.
- Mode B: edit file Excel yang sama di Drive, simpan, lalu tunggu interval trigger.

Untuk mengecek sinkronisasi Mode B:

- lihat baris terakhir `Sync_Log`;
- lihat `Executions` pada Apps Script bila status gagal;
- jangan menghapus data `Anggota` secara manual ketika impor gagal;
- perbaiki Excel dan jalankan `syncExcelToSheet` manual untuk retry.

Google mengirim notifikasi error untuk kegagalan installable trigger dan menyediakan detail pada halaman Executions.

## C. Keamanan akun pribadi

- Aktifkan 2-Step Verification pada akun Google pemilik.
- Jangan membagikan akses edit Sheet/Script kecuali diperlukan.
- Jangan menaruh password, token, cookie, atau hasil export anggota dalam Git.
- Jangan menjadikan file Sheet/Excel public.
- Web App publik hanya boleh menyediakan lookup read-only; jangan membuat `doPost` untuk edit data pada MVP.
- Jangan mencatat nama query mentah ke `Sync_Log` atau execution log.
- Gunakan data dummy ketika meminta bantuan/debugging melalui chat.
- Bila status keanggotaan sensitif, gunakan `ID_ONLY` atau `NAME_AND_ID` sebelum go-live.
- Jangan menulis ID anggota lengkap ke log; bila perlu debugging, gunakan bentuk tersamarkan atau hash.

## D. Update deployment Apps Script

Perubahan source Apps Script tidak otomatis mengubah deployment production.

1. Simpan perubahan.
2. Buka `Deploy → Manage deployments`.
3. Edit deployment aktif dan buat/select versi baru.
4. Deploy.
5. Uji kembali URL `/exec` yang production.

URL `/dev` hanya untuk editor script dan selalu memakai kode terbaru; jangan pasang URL `/dev` ke frontend production.

## E. Troubleshooting

### Pengunjung diminta login Google

Periksa access setting deployment Web App. Akun organisasi tertentu dapat membatasi anonymous access. Jika akun pribadi juga tidak menyediakan setting yang diperlukan, backend perlu dipindahkan ke Worker/API lain.

### Data lama masih muncul

Periksa cache Apps Script, `modifiedTime`, baris terakhir `Sync_Log`, dan deployment version. Pada Mode A, edit Sheet tidak memerlukan redeploy; perubahan kode Apps Script memerlukannya.

### Sinkronisasi berhenti

Buka `Apps Script → Executions`, baca error terakhir, pastikan trigger masih aktif, file ID belum berubah, dan izin Drive belum dicabut.

### Nama atau ID ada tetapi tidak ditemukan

Periksa `status=AKTIF`, lookup policy, format ID, tipe kolom ID sebagai Plain text, spasi/karakter Unicode, duplikat nama normalisasi, dan header kolom. Jangan mengaktifkan fuzzy search sebagai solusi otomatis; perbaiki data atau gunakan ID anggota.

### Trafik mulai tinggi

Pantau error kuota dan latensi. Apps Script cocok untuk MVP/traffic ringan. Jika limit mulai tercapai, pindahkan lookup ke backend Worker dengan database dan rate limiting server-side tanpa mengubah UI utama.

## F. Checklist handoff

- [ ] Pemilik akun dan recovery email tercatat secara privat.
- [ ] Spreadsheet dan Excel tidak public.
- [ ] Script Properties terisi.
- [ ] Lookup policy, pola ID, dan masking telah diuji.
- [ ] Web App `/exec` berhasil dari incognito.
- [ ] Endpoint hanya read-only dan exact-match.
- [ ] Trigger Mode B aktif dan sukses minimal satu kali.
- [ ] Import invalid terbukti tidak merusak `Anggota`.
- [ ] Tidak ada credential/data anggota di repository atau `dist/`.
- [ ] Admin tahu cara edit, melihat log, retry, dan update deployment.
