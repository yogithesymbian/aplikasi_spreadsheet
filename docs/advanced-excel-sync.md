# Mode Lanjutan — Excel Tetap Menjadi Master

Dokumen ini **tidak dipakai pada setup project sekarang**. Gunakan hanya jika file `.xlsx` harus terus diedit sebagai sumber utama dan Google Sheet tidak boleh menjadi master.

Mode ini membutuhkan:

- `apps-script/Sync.gs`;
- `apps-script/Validation.gs`;
- Advanced Drive service;
- `SOURCE_XLSX_FILE_ID`;
- trigger `syncExcelToSheet()` setiap 5–15 menit;
- tab `Import_Staging` dan `Sync_Log`.

`Import_Staging` menampung hasil impor sementara sebelum data aktif diganti. `Sync_Log` mencatat hasil sinkronisasi. Jika impor gagal, tab `Anggota` terakhir yang valid dipertahankan.

Untuk kebutuhan saat ini, jangan aktifkan mode ini. Jalur Google Sheet pada [`google-drive-excel-sync.md`](google-drive-excel-sync.md) lebih sederhana dan sudah mencakup tambah, edit, nonaktifkan, pencarian nama/ID, serta timestamp otomatis.
