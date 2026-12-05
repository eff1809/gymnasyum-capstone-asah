# Database Audit Report

## 1. Informasi Pengujian

Dokumen ini berisi hasil audit dan pengujian database untuk memastikan bahwa struktur, relasi, constraint, dan mekanisme integritas data telah sesuai dengan rancangan database.

| Atribut | Keterangan |
|---|---|
| Database Management System | PostgreSQL |
| Database Provider | Neon |
| PostgreSQL Version | 18.7 |
| Schema | public |
| Database | migration_reconstruction_test |
| Jumlah Migration | 10 |
| Jumlah Tabel | 8 |
| Metode Pengujian | Manual SQL Testing |
| Status Audit | PASS |

Pengujian dilakukan pada database khusus yang terpisah dari database utama untuk menghindari perubahan terhadap lingkungan database produksi.

## 2. Rekonstruksi Migration

Rekonstruksi dilakukan dengan menjalankan sepuluh file migration secara berurutan pada database pengujian yang awalnya tidak memiliki tabel aplikasi.

| Migration | Objek yang Dibuat atau Diubah | Status |
|---|---|---|
| 001 | Tabel users | PASS |
| 002 | Tabel categories | PASS |
| 003 | Tabel products | PASS |
| 004 | Tabel payment_methods | PASS |
| 005 | Tabel purchases | PASS |
| 006 | Tabel purchase_items | PASS |
| 007 | Tabel stock_movements | PASS |
| 008 | Penambahan stock_before, stock_after, dan validasi konsistensi stok | PASS |
| 009 | Penambahan UNIQUE products.name dan index tambahan | PASS |
| 010 | Tabel revoked_tokens untuk pencabutan sesi JWT | PASS |

Seluruh migration berhasil dijalankan tanpa kendala yang menghalangi pembentukan struktur database.

Hasil rekonstruksi menghasilkan delapan tabel pada schema public.

## 3. Audit Struktur Tabel dan Kolom

Audit pertama dilakukan untuk memastikan kesesuaian struktur tabel dengan migration yang telah dijalankan.

Pemeriksaan mencakup:
- Nama tabel.
- Nama kolom.
- Urutan kolom.
- Tipe data.
- Panjang karakter.
- Precision dan scale untuk tipe NUMERIC.
- Nullability.
- Default value.

### Hasil Audit

| Tabel | Jumlah Kolom | Status |
|---|---:|---|
| users | 8 | PASS |
| categories | 5 | PASS |
| products | 10 | PASS |
| payment_methods | 6 | PASS |
| purchases | 9 | PASS |
| purchase_items | 8 | PASS |
| stock_movements | 10 | PASS |
| revoked_tokens | 4 | PASS |
| **Total** | **60** | **PASS** |

Seluruh 60 kolom telah diverifikasi dan sesuai dengan struktur yang didefinisikan dalam migration.

## 4. Audit Foreign Key

Audit kedua dilakukan untuk memastikan hubungan antartabel telah terbentuk dengan benar.

Pemeriksaan mencakup:
- Nama constraint.
- Tabel asal.
- Kolom Foreign Key.
- Tabel referensi.
- Kolom referensi.
- Aturan ON DELETE.
- Aturan ON UPDATE.

### Hasil Audit

| No. | Tabel Asal | Constraint | Referensi | ON DELETE |
|---:|---|---|---|---|
| 1 | products | products_category_fk | categories.id | RESTRICT |
| 2 | purchase_items | fk_purchase_items_product | products.id | RESTRICT |
| 3 | purchase_items | fk_purchase_items_purchase | purchases.id | RESTRICT |
| 4 | purchases | fk_purchases_payment_method | payment_methods.id | RESTRICT |
| 5 | purchases | fk_purchases_user | users.id | RESTRICT |
| 6 | stock_movements | fk_stock_movements_product | products.id | RESTRICT |
| 7 | stock_movements | fk_stock_movements_purchase | purchases.id | RESTRICT |
| 8 | stock_movements | fk_stock_movements_user | users.id | RESTRICT |
| 9 | revoked_tokens | fk_revoked_tokens_user | users.id | CASCADE |

Seluruh sembilan Foreign Key berhasil ditemukan dan sesuai dengan relasi yang dirancang.

Aturan ON UPDATE pada seluruh Foreign Key menggunakan NO ACTION.

**Hasil: PASS.**

## 5. Audit Constraint dan Index

Audit ketiga dilakukan untuk memeriksa keberadaan serta definisi constraint dan index pada seluruh tabel.

### 5.1 Hasil Constraint

| Jenis Constraint | Jumlah | Status |
|---|---:|---|
| Primary Key | 8 | PASS |
| Unique Constraint | 6 | PASS |
| Foreign Key | 9 | PASS |
| Check Constraint | 17 | PASS |
| **Total Constraint Bisnis** | **40** | **PASS** |

Catatan: atribut NOT NULL juga diverifikasi melalui metadata kolom. Pada PostgreSQL 18, NOT NULL dapat muncul sebagai jenis constraint tersendiri dalam katalog sistem.

### 5.2 Hasil Index

| Tabel | Jumlah Index |
|---|---:|
| users | 2 |
| categories | 2 |
| products | 4 |
| payment_methods | 2 |
| purchases | 6 |
| purchase_items | 4 |
| stock_movements | 7 |
| revoked_tokens | 3 |
| **Total** | **30** |

Seluruh 30 index telah ditemukan dan sesuai dengan hasil rekonstruksi migration.

Index yang mendukung Primary Key dan Unique Constraint termasuk dalam jumlah tersebut.

**Hasil: PASS.**

## 6. Pengujian Integritas Data

Pengujian dilakukan secara manual menggunakan SQL untuk memastikan database menolak data yang melanggar aturan integritas.

Setiap pengujian menggunakan transaksi BEGIN dan ROLLBACK agar data sementara tidak tersimpan dalam database.

### 6.1 Pengujian UNIQUE

| No. | Skenario | Target Constraint | Eksepsi PostgreSQL | Status |
|---:|---|---|---|---|
| 01 | Duplikasi alamat email pada tabel users | users_email_key | unique_violation | PASS |
| 02 | Duplikasi nama kategori pada tabel categories | categories_name_unique | unique_violation | PASS |
| 03 | Duplikasi nama produk pada tabel products | uq_products_name | unique_violation | PASS |
| 04 | Duplikasi nomor transaksi pada tabel purchases | uq_purchases_number | unique_violation | PASS |

Keempat pengujian membuktikan bahwa database menolak nilai duplikat pada kolom yang memiliki Unique Constraint.

### 6.2 Pengujian CHECK

| No. | Skenario | Target Constraint | Eksepsi PostgreSQL | Status |
|---:|---|---|---|---|
| 05 | Input harga produk negatif (-5000.00) | products_price_non_negative | check_violation | PASS |
| 06 | Input stok produk negatif (-1) | products_stock_non_negative | check_violation | PASS |
| 07 | Input kuantitas item pembelian nol (0) | chk_purchase_items_quantity | check_violation | PASS |
| 08 | Input status pembelian di luar domain (PAID_INVALID) | chk_purchases_status | check_violation | PASS |

Keempat pengujian membuktikan bahwa database menolak nilai yang melanggar aturan validasi Check Constraint.

### 6.3 Pengujian FOREIGN KEY

| No. | Skenario | Target Constraint | Eksepsi PostgreSQL | Status |
|---:|---|---|---|---|
| 09 | Referensi category_id fiktif pada tabel products | products_category_fk | foreign_key_violation | PASS |
| 10 | Referensi user_id fiktif pada tabel purchases | fk_purchases_user | foreign_key_violation | PASS |

Kedua pengujian membuktikan bahwa database menolak referensi ke record induk yang tidak tersedia.

### 6.4 Pengujian Stock Movement

| No. | Skenario | Target Constraint | Eksepsi PostgreSQL | Status |
|---:|---|---|---|---|
| 11 | Inkonsistensi kalkulasi stock_after dari stock_before | chk_stock_movements_stock | check_violation | PASS |
| 12 | Jenis pergerakan stok di luar domain (RETUR) | chk_stock_movements_type | check_violation | PASS |

Kedua pengujian membuktikan bahwa database menolak jenis pergerakan stok yang tidak valid dan kalkulasi stok yang tidak konsisten.

### 6.5 Rekapitulasi Pengujian

| Kelompok Pengujian | Jumlah | PASS | FAIL |
|---|---:|---:|---:|
| UNIQUE | 4 | 4 | 0 |
| CHECK | 4 | 4 | 0 |
| FOREIGN KEY | 2 | 2 | 0 |
| Stock Movement | 2 | 2 | 0 |
| **Total** | **12** | **12** | **0** |

Seluruh 12 skenario pengujian menghasilkan status PASS.

## 7. Verifikasi Kebersihan Database

Setelah seluruh pengujian integritas selesai, dilakukan pemeriksaan jumlah record pada setiap tabel.

Hasil pemeriksaan:

| No. | Tabel | Jumlah Record |
|---:|---|---:|
| 1 | users | 0 |
| 2 | categories | 0 |
| 3 | products | 0 |
| 4 | payment_methods | 0 |
| 5 | purchases | 0 |
| 6 | purchase_items | 0 |
| 7 | stock_movements | 0 |
| 8 | revoked_tokens | 0 |
| **Total** | | **0** |

Seluruh tabel tidak memiliki record pengujian yang tertinggal.

Hal ini menunjukkan bahwa penggunaan transaksi BEGIN dan ROLLBACK berhasil menjaga database tetap bersih setelah pengujian.

## 8. Kesimpulan Audit

Berdasarkan proses rekonstruksi, pemeriksaan struktur, audit relasi, pemeriksaan constraint dan index, serta pengujian integritas data, database telah memenuhi seluruh pemeriksaan yang dilakukan.

Ringkasan hasil akhir:

- 10 migration berhasil direkonstruksi.
- 8 tabel berhasil diverifikasi.
- 60 kolom berhasil diverifikasi.
- 8 Primary Key sesuai.
- 6 Unique Constraint sesuai.
- 9 Foreign Key sesuai.
- 17 Check Constraint sesuai.
- 30 Index berhasil diverifikasi.
- 12 skenario pengujian integritas menghasilkan PASS.
- Seluruh tabel kembali kosong setelah pengujian.

**Kesimpulan: Database reconstruction and integrity audit — PASS.**

Database pengujian siap digunakan sebagai dasar untuk tahap integrasi backend Express.js, dengan tetap mempertahankan pemisahan antara database pengujian dan database utama.

### Audit Struktur Tabel Users & Revoked Tokens (Authentication)

**Tujuan:** Memastikan struktur tabel `users` dan `revoked_tokens` sesuai dengan kebutuhan authentication, authorization, serta pencabutan sesi (logout) aplikasi Gymnasium POS.

**Hasil pemeriksaan tabel `users`:**

- Primary Key menggunakan UUID dengan default `gen_random_uuid()`.
- Kolom `email` memiliki constraint UNIQUE.
- Kolom `password_hash` menggunakan tipe TEXT.
- Kolom `role` memiliki constraint CHECK (`ADMIN` dan `STAFF`).
- Kolom `is_active` memiliki default TRUE.
- Kolom timestamp menggunakan TIMESTAMPTZ.
- Seluruh kolom wajib memiliki constraint NOT NULL.

**Hasil pemeriksaan tabel `revoked_tokens`:**

- Primary Key menggunakan kolom `jti` bertipe UUID (NOT NULL).
- Kolom `user_id` bertipe UUID (NOT NULL) berelasi dengan `users.id` melalui Foreign Key.
- Kolom `expires_at` dan `revoked_at` (default `now()`) menggunakan TIMESTAMPTZ (NOT NULL).
- Dilengkapi index untuk pencarian `user_id` serta pembersihan berkala berdasarkan `expires_at`.

**Kesimpulan:**

Struktur tabel `users` dan `revoked_tokens` telah memenuhi kebutuhan authentication, role-based access control, dan mekanisme token revocation saat logout.

**Status:** PASSED

**Catatan:** Implementasi aplikasi tetap harus memastikan password di-hash sebelum disimpan, validasi role dilakukan di backend, akun nonaktif tidak dapat melakukan autentikasi, dan token yang dicabut diperiksa pada middleware autentikasi.