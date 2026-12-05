# PRD Backend & API Gymnasyum (Tugas Dicka)

Tim A26-CS307 · Asah 2026 · Penanggung jawab: Dicka (AI Full-Stack Developer, backend/API) · Versi 1.0 · 4 Des 2026

## 1. Ringkasan

Gymnasyum adalah UMKM gym dan private coaching yang mencatat pembelian lewat Google Form dan spreadsheet. Proyek ini membangun prototype web POS internal yang dapat dikonfigurasi. Dokumen ini membatasi diri pada bagian yang menjadi tanggung jawab Dicka: **backend REST API (Express), database PostgreSQL (Neon), autentikasi dan peran, deploy publik, serta integrasi backend dengan layanan AI (FastAPI) milik Efra**. UI dikerjakan Ayu, dan model serta layanan AI dikerjakan Efra.

## 2. Tujuan dan Indikator Keberhasilan

| Tujuan | Indikator keberhasilan (dari Project Plan) |
| --- | --- |
| Admin dapat mengelola barang, harga, stok awal, dan metode pembayaran | Staff tidak dapat membuka menu admin; input salah ditolak dengan pesan jelas |
| Staff dapat mencatat pembelian | Pembelian tersimpan dan muncul di riwayat dengan nominal sesuai; status berhasil/gagal/diproses terlihat |
| Stok otomatis dan riwayat pergerakan | Stok tidak pernah negatif; riwayat memuat stok sebelum dan sesudah; total per periode sama dengan hitungan manual |
| Integrasi AI lewat backend | Frontend tidak memanggil layanan AI langsung; API key hanya di server; kegagalan AI ditangani dengan pesan jelas |
| Deploy publik | Tautan publik dapat dibuka di ponsel dan laptop; alur utama berjalan penuh |

## 3. Ruang Lingkup

### Dalam lingkup (Dicka)

- Repo GitHub monorepo, `.gitignore`, `.env.example`, README
- Skema dan migrasi database, seed data
- REST API `/api/v1/...` dengan validasi Joi
- Login JWT dan kontrol akses berdasarkan peran (admin, staff)
- Pencatatan pembelian dalam satu transaksi database, pembaruan stok, riwayat pergerakan stok
- Ringkasan pembelian per periode
- Endpoint penghubung ke layanan AI (status stok dan ringkasan Generative AI), termasuk penyimpanan riwayat ringkasan
- Deploy backend dan database, health check
- Dokumentasi arsitektur, skema database, dan kontrak API

### Di luar lingkup

- Payment gateway atau sistem pembayaran produksi (metode pembayaran hanya dicatat)
- Integrasi dengan sistem atau data aktual Gymnasyum
- Restock atau pembelian otomatis
- Booking, keanggotaan, pembukuan keuangan, checklist kerja staff
- Antarmuka pengguna (Ayu) dan pelatihan model (Efra)

### Asumsi tim

- Pembelian yang dicatat staff **menambah stok** (barang diterima).
- Pengurangan stok (pemakaian atau penjualan) dicatat sebagai **pergerakan stok** agar kondisi stok dapat dianalisis.
- Data yang dipakai adalah data sintetis berlabel "synthetic".

## 4. Pengguna dan Peran

| Peran | Hak akses |
| --- | --- |
| Admin | Kelola barang, harga, stok awal, metode pembayaran; lihat stok terkini, riwayat, ringkasan, status AI; minta ringkasan Gen AI |
| Staff | Catat pembelian dan pemakaian stok; lihat riwayat pembelian. Tidak dapat mengakses endpoint admin |

## 5. Arsitektur dan Struktur Repo

```
apps/api          Express REST API (src/server.js)
apps/web          React + Vite + Tailwind + Axios
apps/ai-service   FastAPI (model klasifikasi + Gen AI)
database/         migrations/, seeds/
docs/             api/, architecture/, database/, user-guide/
packages/shared   kode bersama (konstanta, skema validasi)
```

Alur: Frontend (Axios) → Backend Express `/api/v1/...` → PostgreSQL (Neon). Untuk fitur AI: Frontend → Backend → Layanan AI (FastAPI) → API Gemini. Frontend tidak pernah memanggil layanan AI atau menyimpan API key.

**Stack backend:** Node.js, Express, `pg`, Joi, `jsonwebtoken`, `bcrypt`, `cors`, `dotenv`. Seluruh rahasia lewat environment variable.

## 6. Kebutuhan Fungsional

Prioritas: **P0** wajib sebelum fitur dibekukan (6 Des), **P1** wajib untuk akhir Minggu 3, **P2** tambahan bila waktu ada.

### 6.1 Fondasi (P0)

- **FR-01** Repo memiliki `.gitignore` (node\_modules, .env, dist), `.env.example` tanpa nilai rahasia, dan README berisi cara instalasi dan menjalankan.
- **FR-02** Root `package.json` memakai workspaces untuk `apps/*` dan `packages/*`.
- **FR-03** Endpoint `GET /api/v1/health` mengecek koneksi database dan mengembalikan status.

### 6.2 Autentikasi dan hak akses (P0)

- **FR-04** `POST /api/v1/auth/login` memvalidasi email dan password, mengembalikan JWT dan data peran.
- **FR-05** Login salah ditolak dengan pesan jelas tanpa membocorkan apakah email atau password yang salah.
- **FR-06** Middleware autentikasi dan middleware peran. Staff yang mengakses endpoint admin menerima 403.
- **FR-07** Password disimpan sebagai hash bcrypt. Seed membuat satu akun admin dan satu akun staff untuk uji.

### 6.3 Kelola barang dan metode pembayaran (P0, admin)

- **FR-08** CRUD `/api/v1/items`: nama, kategori, harga, stok awal, stok minimum.
- **FR-09** CRUD `/api/v1/payment-methods`: nama, status aktif.
- **FR-10** Validasi Joi: nama tidak boleh kosong, harga tidak boleh negatif, stok awal bilangan bulat tidak negatif. Input salah mengembalikan 400 dengan pesan per field.
- **FR-11** Stok awal tercatat sebagai pergerakan stok pertama pada riwayat.

### 6.4 Pencatatan pembelian dan stok (P1)

- **FR-12** `POST /api/v1/purchases`: item, jumlah, harga, tanggal, metode pembayaran. Disimpan bersama pergerakan stok dalam **satu transaksi database**; bila gagal, semua dibatalkan.
- **FR-13** Validasi: jumlah lebih dari 0, tanggal wajib dan valid, metode pembayaran harus salah satu yang aktif.
- **FR-14** `GET /api/v1/purchases` dengan filter periode dan metode, mengembalikan nominal total dan status (berhasil, gagal, diproses).
- **FR-15** `POST /api/v1/stock-movements` untuk pemakaian atau penjualan. Ditolak bila jumlah melebihi stok (stok tidak pernah negatif).
- **FR-16** `GET /api/v1/stock-movements` memuat stok sebelum dan sesudah untuk setiap pergerakan.
- **FR-17** `GET /api/v1/stocks` menampilkan stok terkini tiap barang.
- **FR-18** `GET /api/v1/reports/purchase-summary?period=day|week|month` mengembalikan total per periode. Periode kosong mengembalikan data kosong yang jelas ("belum ada data").

### 6.5 Integrasi layanan AI (P1)

- **FR-19** Backend menghitung fitur tiap barang dari database (rata-rata pemakaian harian, tren, rasio stok terhadap stok minimum), mengirimnya ke FastAPI, dan menyajikan status Safe, Need Attention, atau Restock Priority beserta skor di `GET /api/v1/stocks`.
- **FR-20** `POST /api/v1/ai/summaries` (admin): mengirim data agregat dan hasil model ke layanan AI, menyimpan ringkasan ke tabel `ai_summaries`, lalu mengembalikannya. `GET /api/v1/ai/summaries` menampilkan riwayat.
- **FR-21** Timeout dan percobaan ulang terbatas untuk pemanggilan layanan AI. Bila layanan gagal atau kuota habis, backend mengembalikan pesan jelas dan ringkasan cadangan berbasis template, sementara pencatatan pembelian tetap berjalan.
- **FR-22** Hasil AI hanya mendukung monitoring dan tidak memicu restock otomatis.

### 6.6 Deploy dan dokumentasi (P0 untuk deploy, P1 untuk dokumen)

- **FR-23** Backend ter-deploy di Render dan database di Neon, dapat diakses publik, dengan CORS hanya untuk domain frontend.
- **FR-24** Dokumen kontrak API di `docs/api`, skema database di `docs/database`, dan arsitektur di `docs/architecture`.

## 7. Skema Database

| Tabel | Kolom utama |
| --- | --- |
| `users` | id, nama, email (unik), password\_hash, role (admin/staff), created\_at |
| `items` | id, nama, kategori, harga (>= 0), stok (CHECK >= 0), stok\_minimum, aktif, created\_at |
| `payment_methods` | id, nama (unik), aktif |
| `purchases` | id, user\_id, payment\_method\_id, tanggal, total, status (berhasil/gagal/diproses), created\_at |
| `purchase_items` | id, purchase\_id, item\_id, jumlah (> 0), harga\_satuan, subtotal |
| `stock_movements` | id, item\_id, tipe (masuk/pakai/stok\_awal), jumlah, stok\_sebelum, stok\_sesudah, purchase\_id (opsional), tanggal, created\_by |
| `ai_summaries` | id, requested\_by, periode, isi\_ringkasan, sumber (ai/template), created\_at |

Catatan desain:

- Migrasi berupa file SQL berurutan di `database/migrations`; seed data sintetis di `database/seeds`.
- Constraint database (`CHECK (stok >= 0)`, `CHECK (jumlah > 0)`) menjadi lapisan pengaman kedua setelah validasi Joi.
- Pembaruan stok memakai `SELECT ... FOR UPDATE` dalam transaksi agar tidak terjadi race condition.
- Indeks pada `purchases(tanggal)` dan `stock_movements(item_id, tanggal)` untuk filter periode.

## 8. Kontrak API (Ringkas)

Semua endpoint berawalan `/api/v1`. Autentikasi memakai header `Authorization: Bearer <token>`.

| Method | Endpoint | Peran | Fungsi |
| --- | --- | --- | --- |
| GET | /health | publik | Cek server dan database |
| POST | /auth/login | publik | Login, mengembalikan JWT |
| GET, POST, PUT, DELETE | /items | admin (GET: semua peran) | Kelola barang |
| GET, POST, PUT, DELETE | /payment-methods | admin (GET: semua peran) | Kelola metode pembayaran |
| GET, POST | /purchases | admin, staff | Riwayat dan catat pembelian |
| GET, POST | /stock-movements | admin, staff | Riwayat dan catat pemakaian |
| GET | /stocks | admin | Stok terkini dan status AI |
| GET | /reports/purchase-summary | admin | Ringkasan per periode |
| GET, POST | /ai/summaries | admin | Riwayat dan buat ringkasan Gen AI |

**Format respons sukses:** `{ "success": true, "data": ... }`

**Format respons error:** `{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [{ "field": "harga", "message": "..." }] } }`

| Kode HTTP | Kasus |
| --- | --- |
| 400 | Validasi gagal |
| 401 | Token tidak ada atau tidak valid, login salah |
| 403 | Peran tidak berhak |
| 404 | Data tidak ditemukan |
| 409 | Konflik (misalnya stok tidak cukup, nama duplikat) |
| 502/503 | Layanan AI gagal atau tidak tersedia |

Kontrak endpoint ke layanan AI (request dan response FastAPI) disepakati bersama Efra dan didokumentasikan di `docs/api`.

## 9. Kebutuhan Non-Fungsional

- **Keamanan:** API key, `DATABASE_URL`, dan JWT secret hanya di environment variable; tidak ada kredensial di repo; commit diperiksa sebelum merge.
- **Keandalan:** transaksi atomik untuk pembelian; penanganan error terpusat; server tidak crash saat database atau layanan AI gagal.
- **Kinerja free tier:** instance Render dapat tidur (cold start) dan Neon dapat suspend. Frontend perlu indikator memuat; backend menyediakan health check untuk membangunkan layanan.
- **Data:** hanya data sintetis berlabel "synthetic", tanpa data pribadi nyata.
- **Kompatibilitas:** API dipakai dari ponsel, tablet, dan laptop lewat frontend yang sama; CORS dikonfigurasi sesuai.

## 10. Rencana Pengujian

| Fitur | Skenario | Hasil yang diharapkan |
| --- | --- | --- |
| Login dan hak akses | Akun benar, akun salah, staff membuka endpoint admin | Masuk, ditolak dengan pesan jelas, 403 |
| Kelola barang | Tambah barang Rp15.000 stok awal 20; ulangi dengan nama kosong dan harga negatif | Tersimpan sesuai input; input salah ditolak 400 |
| Pencatatan pembelian | 3 unit @Rp15.000 dengan QRIS; ulangi dengan jumlah 0, tanggal kosong, metode di luar pilihan | Riwayat Rp45.000 dan QRIS; input tidak valid ditolak |
| Stok dan riwayat | Stok 20, masuk 10, pakai 5, lalu pakai 100 | Stok 30 lalu 25 dengan riwayat sebelum/sesudah; pakai 100 ditolak, stok tidak negatif |
| Ringkasan periode | 10 transaksi uji bertotal diketahui; filter hari, minggu, bulan, periode kosong | Total sama dengan hitungan manual; periode kosong "belum ada data" |
| Integrasi AI | Layanan AI normal, API key tidak valid, layanan mati | Status stok tampil; saat gagal muncul pesan jelas dan ringkasan cadangan |

Hasil uji dicatat di Google Sheets bersama (ID uji, skenario, hasil aktual, lulus/gagal, tanggal uji ulang). Bug dicatat sebagai Issues di GitHub Projects dengan label prioritas.

## 11. Rencana Kerja Tersisa

Per 4 Des 2026 baru repo monorepo yang selesai. Fitur dibekukan 6 Des, jadi urutan kerja berikut berlaku:

| Waktu | Pekerjaan | Hasil |
| --- | --- | --- |
| 4 Des (hari ini) | FR-01 sampai FR-03, skema dan migrasi database, koneksi Neon, deploy awal backend | Repo rapi, tabel terbentuk, `/health` online |
| 5 Des | FR-04 sampai FR-11, kontrak API ke Ayu dan Efra | Login dan kelola barang berjalan; endpoint stub untuk sisanya |
| 6 Des | FR-12 sampai FR-18, integrasi dasar FR-19 | Alur admin → staff → stok → riwayat berjalan di tautan publik |
| 7 sampai 13 Des | FR-20 sampai FR-22, pengujian, perbaikan bug, dokumentasi | Semua skenario uji dijalankan; dokumen arsitektur dan database selesai |

Bila tenggat 6 Des tidak tercapai untuk semua item, prioritaskan P0 dan alur utama (login, barang, pembelian, stok, riwayat). Sesuai Project Plan, fitur tambahan diturunkan prioritasnya, dan prediksi batch dapat disimpan di database sebagai cadangan integrasi AI. Pertimbangkan juga meminta bantuan pasangan cadangan atau mengomunikasikan risiko ke tim sedini mungkin.

## 12. Risiko

| Risiko | Penanganan | Cadangan |
| --- | --- | --- |
| Waktu sempit sebelum pembekuan fitur | Kerjakan sesuai prioritas P0 lalu P1; endpoint stub sejak awal | Pangkas fitur tambahan; alihkan tugas ke pasangan cadangan |
| Kontrak API berubah dan integrasi terlambat | Sepakati kontrak tertulis; versi `/api/v1` | Integrasi bertahap |
| API key atau `DATABASE_URL` terunggah ke repo | `.gitignore`, `.env.example`, periksa commit | Cabut dan ganti kunci segera |
| Free tier lambat atau kuota habis saat penilaian | Health check berkala, pantau kuota | Pindah penyedia (Supabase), skrip deploy ulang dan data seed |
| Layanan Gen AI lambat atau kuota habis | Timeout dan retry terbatas | Ringkasan template |

## 13. Definisi Selesai

- Semua endpoint P0 dan P1 berfungsi di tautan publik dan sesuai kontrak.
- Staff tidak dapat mengakses endpoint admin; stok tidak pernah negatif.
- Total per periode sama dengan hitungan manual pada data uji.
- Tidak ada kredensial di repo; `.env.example` dan README lengkap.
- Hasil uji tercatat dan bug kritis sudah diuji ulang.
- Dokumentasi kontrak API, skema database, dan arsitektur tersedia di folder `docs`.
