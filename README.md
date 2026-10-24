# Cek Anggota Online

Repository ini sementara berisi spesifikasi produk dan panduan integrasi untuk aplikasi pengecekan status anggota melalui nama, ID anggota, atau kombinasi keduanya.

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

Status: **specification ready, implementation not started**.
