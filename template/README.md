# Template data anggota

File yang perlu di-upload:

- [`template-data-anggota.xlsx`](template-data-anggota.xlsx)

Isi workbook:

- `Anggota` — satu-satunya tab yang perlu diedit.
- `Petunjuk` — langkah setup singkat.
- `Import_Staging` — tab internal tersembunyi; abaikan pada mode sederhana.
- `Sync_Log` — tab internal tersembunyi; abaikan pada mode sederhana.

Setelah file dikonversi menjadi Google Sheets dan `setupProject()` dijalankan, kolom `updated_at` terisi otomatis ketika `id_anggota`, `nama`, atau `status` berubah.

Baris `Siti Rahmawati`, `Budi Santoso`, dan `Rina Kartika` adalah data dummy. Hapus atau ganti sebelum memasukkan data asli.
