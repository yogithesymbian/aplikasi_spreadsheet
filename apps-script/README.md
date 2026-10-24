# Google Apps Script backend

Folder ini siap disalin ke project Apps Script yang terhubung dengan akun Google pemilik.

## Setup termudah — Google Sheet sebagai master

1. Upload `template/template-data-anggota.xlsx` ke Google Drive.
2. Buka dengan Google Sheets, lalu pilih `File → Save as Google Sheets`.
3. Dari file hasil konversi, buka `Extensions → Apps Script`.
4. Ganti isi `Code.gs` bawaan dengan isi file `apps-script/Code.gs` ini.
5. Simpan, pilih fungsi `setupProject`, lalu klik **Run** satu kali dan izinkan akses.
6. Kembali ke Sheet. Edit hanya tab `Anggota`; `updated_at` terisi otomatis setiap ID, nama, atau status berubah.

`setupProject()` otomatis mengisi Script Properties berikut, jadi tidak perlu diketik manual:

- `SPREADSHEET_ID`
- `ACTIVE_SHEET_NAME=Anggota`
- `LOOKUP_POLICY=NAME_OR_ID`
- `MEMBER_ID_PATTERN=^[A-Z]{3}-[0-9]{6}$`
- `DATA_VERSION`

Tab `Import_Staging` dan `Sync_Log` adalah tab internal yang dibuat dan disembunyikan otomatis. Keduanya tidak perlu disentuh untuk mode sederhana.

Untuk mode sinkronisasi Excel tambahkan:

```text
SOURCE_XLSX_FILE_ID=<id file .xlsx>
STAGING_SHEET_NAME=Import_Staging
```

## Deployment mode sederhana

1. Klik `Deploy → New deployment → Web app`.
2. Pilih `Execute as: Me` dan akses publik/anonymous yang tersedia.
3. Deploy, lalu salin URL `/exec`.
4. Setelah URL bekerja dari incognito, ubah `dist/config.js` menjadi `mode: "api"` dan isi `endpoint`.

Mode ini tidak membutuhkan Advanced Drive service, `Sync.gs`, `Validation.gs`, atau perubahan `appsscript.json`.

## Mode lanjutan — Excel tetap menjadi master

Gunakan `Sync.gs`, `Validation.gs`, manifest, dan Advanced Drive service hanya bila file `.xlsx` harus terus diedit sebagai sumber utama. Tambahkan Script Properties `SOURCE_XLSX_FILE_ID` dan `STAGING_SHEET_NAME`, lalu jalankan `installSyncTrigger()` satu kali.

Jangan memasukkan isi database, token, atau credential ke repository. Ikuti panduan lengkap di `docs/google-drive-excel-sync.md`.
