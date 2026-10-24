# Google Apps Script backend

Folder ini siap disalin ke project Apps Script yang terhubung dengan akun Google pemilik.

## Script Properties wajib

```text
SPREADSHEET_ID=<id Google Sheet>
ACTIVE_SHEET_NAME=Anggota
LOOKUP_POLICY=NAME_OR_ID
MEMBER_ID_PATTERN=^[A-Z]{3}-[0-9]{6}$
```

Untuk mode sinkronisasi Excel tambahkan:

```text
SOURCE_XLSX_FILE_ID=<id file .xlsx>
STAGING_SHEET_NAME=Import_Staging
```

## Deployment

1. Salin semua file `.gs` dan isi manifest `appsscript.json`.
2. Aktifkan Advanced Drive service.
3. Jalankan `doGet` melalui test deployment dengan data dummy.
4. Deploy sebagai Web App yang berjalan sebagai pemilik akun.
5. Setelah URL `/exec` bekerja dari incognito, ubah `dist/config.js` menjadi `mode: "api"` dan isi `endpoint`.
6. Bila Excel menjadi master, jalankan `installSyncTrigger()` satu kali untuk memasang trigger 15 menit.

Jangan memasukkan isi database, token, atau credential ke repository. Ikuti panduan lengkap di `docs/google-drive-excel-sync.md`.
