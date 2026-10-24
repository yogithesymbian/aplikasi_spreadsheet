# Setup Google Drive — Jalur yang Dipakai

Dokumen ini adalah satu-satunya panduan setup yang perlu diikuti untuk project sekarang.

## Keputusan final

Gunakan **Google Sheets sebagai database utama**.

- File `.xlsx` hanya dipakai sekali sebagai template awal.
- Setelah dikonversi, tambah dan edit anggota langsung di Google Sheets.
- Tidak perlu Advanced Drive API.
- Tidak perlu trigger sinkronisasi 15 menit.
- Tidak perlu mengatur `Import_Staging` atau `Sync_Log`.
- `updated_at` terisi otomatis oleh Apps Script.

`Import_Staging` dan `Sync_Log` adalah tab internal tersembunyi. Abaikan keduanya. Mode Excel-master yang memakai tab tersebut tidak digunakan pada setup ini.

## Bagian 1 — Menyiapkan spreadsheet

Jika kamu sudah menjalankan `setupProject()` dan melihat toast `Template siap`, lewati bagian ini dan lanjut ke **Bagian 2**.

1. Upload [`template/template-data-anggota.xlsx`](../template/template-data-anggota.xlsx) ke Google Drive.
2. Klik kanan file → `Open with → Google Sheets`.
3. Pilih `File → Save as Google Sheets`.
4. Dari Google Sheet hasil konversi, buka `Extensions → Apps Script`.
5. Hapus isi `Code.gs` bawaan.
6. Salin seluruh isi [`apps-script/Code.gs`](../apps-script/Code.gs) ke editor.
7. Klik Save.
8. Pada pilihan function, pilih `setupProject`.
9. Klik Run dan setujui permission Google.
10. Kembali ke spreadsheet dan refresh halaman.

Hasil yang benar:

- tab `Anggota` terlihat;
- menu `Cek Anggota` muncul;
- kolom `status` mempunyai pilihan `AKTIF` dan `NONAKTIF`;
- tab `Import_Staging` dan `Sync_Log` tersembunyi;
- mengubah ID, nama, atau status membuat `updated_at` berubah otomatis.

Mulai sekarang, edit hanya tab `Anggota`.

## Bagian 2 — Deploy Apps Script sebagai API

Ini adalah langkah berikutnya setelah setup spreadsheet selesai.

1. Buka kembali `Extensions → Apps Script`.
2. Klik `Deploy → New deployment`.
3. Di samping `Select type`, klik ikon pengaturan lalu pilih `Web app`.
4. Isi description, misalnya `Cek Anggota API v1`.
5. Pilih `Execute as: Me`.
6. Pada `Who has access`, pilih opsi yang mengizinkan pengunjung tanpa login, biasanya `Anyone`.
7. Klik `Deploy` dan setujui permission bila diminta.
8. Salin **Web app URL** yang berakhir dengan `/exec`.

Google mendokumentasikan alur deployment melalui `Deploy → New deployment → Web app`, dan mode `Execute as me` menjalankan script sebagai pemilik. Lihat [dokumentasi resmi Apps Script Web Apps](https://developers.google.com/apps-script/guides/web).

Jangan memakai URL `/dev`; URL tersebut hanya untuk editor. Gunakan URL production `/exec`.

## Bagian 3 — Tes endpoint

Gunakan data yang memang ada pada tab `Anggota`. Bila baris dummy belum dihapus, contoh pengujian:

```text
WEB_APP_URL/exec?method=name&name=Siti%20Rahmawati
```

dan:

```text
WEB_APP_URL/exec?method=id&memberId=AGT-000123
```

Respons yang benar:

```json
{
  "ok": true,
  "found": true,
  "displayName": "Siti Rahmawati",
  "maskedMemberId": "AGT-•••123",
  "status": "TERDAFTAR"
}
```

Tes URL `/exec` melalui jendela incognito. Jika incognito meminta login Google, periksa kembali pilihan `Who has access` pada deployment.

## Bagian 4 — Hubungkan API ke website

Setelah kedua URL tes mengembalikan JSON yang benar:

1. Simpan URL `/exec` sebagai environment secret hosting bernama `GOOGLE_APPS_SCRIPT_URL`.
2. Jangan menaruh URL tersebut di [`web/config.js`](../web/config.js); browser cukup memakai path same-origin `/api/member`.
3. Jangan mengubah `lookupPolicy` kecuali memang ingin mengganti metode pencarian.
4. Jalankan `npm run build`, `npm test`, dan `npm run check:artifact`, lalu deploy ulang Site.

Pada Site yang sudah aktif, secret ini telah dikonfigurasi. Saat URL deployment Apps Script diganti, perbarui environment secret yang sama lalu deploy ulang versi Site agar revisi environment diterapkan.

URL Apps Script bukan credential Google, tetapi menyimpannya server-side mengurangi penyalahgunaan langsung. Jangan pernah memasukkan password, OAuth token, atau isi database ke source code.

## Cara mengelola anggota setelah live

### Menambah anggota

Tambahkan baris pada tab `Anggota`:

```text
AGT-000999 | Nama Anggota | AKTIF | otomatis | catatan opsional
```

Jangan mengetik kolom `updated_at`; script akan mengisinya.

### Mengubah anggota

Edit ID, nama, atau status. `updated_at` otomatis diperbarui.

### Menonaktifkan anggota

Ubah status menjadi `NONAKTIF`. Data tersebut tidak akan dianggap terdaftar oleh website.

### Menghapus anggota

Hapus baris yang bersangkutan. Jangan menyisakan ID duplikat.

## Troubleshooting

### updated_at tidak berubah

- Pastikan script dibuat melalui `Extensions → Apps Script` dari spreadsheet yang benar.
- Pastikan fungsi bernama `onEdit` masih ada.
- Refresh Google Sheets setelah menjalankan `setupProject()`.
- Edit salah satu kolom A–C, bukan kolom `updated_at`.

### Hasil selalu tidak ditemukan

- Pastikan status anggota `AKTIF`.
- Pastikan ID mengikuti format `AGT-000123`.
- Pastikan ejaan nama sama; pencarian menggunakan exact-match.
- Pastikan deployment memakai kode versi terbaru.

### Kode diubah tetapi API masih memakai versi lama

1. Klik `Deploy → Manage deployments`.
2. Edit deployment Web App.
3. Pilih atau buat version baru.
4. Deploy kembali.

### Opsi Anyone tidak tersedia

Akun atau kebijakan Google Workspace mungkin melarang akses anonymous. Jangan mengubah Sheet menjadi public. Gunakan akun yang mengizinkan Web App anonymous atau pindahkan API ke backend lain.

## Checklist selesai

- [ ] `setupProject()` sudah dijalankan.
- [ ] Edit data membuat `updated_at` berubah otomatis.
- [ ] Web App sudah di-deploy sebagai pemilik.
- [ ] URL `/exec` berhasil dibuka dari incognito.
- [ ] Pencarian nama menghasilkan JSON yang benar.
- [ ] Pencarian ID menghasilkan JSON yang benar.
- [ ] URL `/exec` sudah disimpan sebagai environment secret `GOOGLE_APPS_SCRIPT_URL`.
- [ ] `web/config.js` hanya menunjuk `/api/member` dan tidak mengandung URL Apps Script.
- [ ] Website sudah di-deploy ulang.
