# Cek Anggota Online

Implementasi aplikasi pengecekan status anggota melalui nama, ID anggota, atau kombinasi keduanya. Frontend demo sudah dipublikasikan sebagai ChatGPT Site private; backend Google Apps Script tersedia untuk disambungkan ke akun Google pemilik.

Demo private: <https://cek-anggota-online.jaunty-jay-1068.chatgpt.site>

## Dokumen utama

- [Requirements](.kiro/specs/cek-data-anggota/requirements.md)
- [Design](.kiro/specs/cek-data-anggota/design.md)
- [Implementation tasks](.kiro/specs/cek-data-anggota/tasks.md)
- [Panduan Google Drive dan Excel](docs/google-drive-excel-sync.md)

## Keputusan arsitektur singkat

- Frontend buildless berada di `dist/`, mengikuti pola project `yo_utils`/Lolos Upload.
- Data anggota tidak dimasukkan ke `dist/` dan tidak dikirim sekaligus ke browser.
- Google Sheet menjadi sumber data utama yang paling sederhana untuk diedit.
- Google Apps Script membaca Sheet dan hanya mengembalikan hasil pencarian exact-match.
- Metode pencarian dapat dikonfigurasi sebagai `nama`, `ID anggota`, atau `nama + ID`; mode production yang disarankan adalah ID atau kombinasi keduanya.
- File Excel lama dapat diimpor sekali, atau dipertahankan sebagai sumber dengan sinkronisasi terjadwal.
- Demo pertama dipublikasikan sebagai ChatGPT Site dengan data dummy; akun Google pribadi disambungkan setelah pemilik melakukan deployment Apps Script.

## Menjalankan lokal

```bash
npm test
npm run serve
```

Buka `http://localhost:4173`. Data demo yang aktif:

- Nama: `Siti Rahmawati`
- ID anggota: `AGT-000123`

## Menghubungkan data asli

1. Upload [template Excel siap pakai](template/template-data-anggota.xlsx) ke Google Drive dan konversi menjadi Google Sheets.
2. Salin `apps-script/Code.gs` ke Apps Script yang dibuka dari spreadsheet tersebut.
3. Jalankan `setupProject()` satu kali; timestamp, dropdown, tab internal, dan Script Properties disiapkan otomatis.
4. Deploy Web App dan uji URL `/exec` dari incognito.
5. Ubah `mode` pada `dist/config.js` menjadi `api` dan isi `endpoint` dengan URL `/exec`.
6. Jalankan test dan deploy ulang Site.

Jangan memasukkan data anggota asli, credential, atau token ke repository.

Status: **frontend demo dan source backend selesai; koneksi akun Google pribadi menunggu setup pemilik**.
