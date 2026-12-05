# Database Design Documentation

## 1. Informasi Umum

| Atribut | Keterangan |
|---|---|
| Database Management System | PostgreSQL |
| Database Provider | Neon |
| PostgreSQL Version | 18.7 |
| Schema | public |
| Jumlah Tabel | 8 |
| Jumlah Migration | 10 |
| Database Environment | Development / Testing |

Database dirancang untuk mendukung operasional UMKM, meliputi pengelolaan pengguna, autentikasi & pencabutan token, kategori produk, inventaris, transaksi pembelian, metode pembayaran, serta pencatatan pergerakan stok.

## 2. Struktur Database

Database terdiri dari delapan tabel utama:

| No. | Tabel | Deskripsi |
|---:|---|---|
| 1 | users | Menyimpan informasi pengguna dan hak akses. |
| 2 | categories | Menyimpan kategori produk. |
| 3 | products | Menyimpan informasi produk dan kondisi inventaris. |
| 4 | payment_methods | Menyimpan metode pembayaran. |
| 5 | purchases | Menyimpan informasi transaksi pembelian. |
| 6 | purchase_items | Menyimpan rincian produk dalam setiap transaksi. |
| 7 | stock_movements | Mencatat riwayat perubahan stok produk. |
| 8 | revoked_tokens | Menyimpan daftar JWT yang telah dicabut (blacklist) sebelum kedaluwarsa. |

## 3. Detail Struktur Tabel

Keterangan:
- PK: Primary Key
- FK: Foreign Key
- UK: Unique Constraint
- NN: NOT NULL

### 3.1 users

Menyimpan data pengguna aplikasi beserta informasi autentikasi dan perannya.

| Kolom | Tipe Data | Aturan |
|---|---|---|
| id | UUID | PK, NN, DEFAULT gen_random_uuid() |
| name | VARCHAR(100) | NN |
| email | VARCHAR(255) | NN, UK |
| password_hash | TEXT | NN |
| role | VARCHAR(20) | NN, CHECK ADMIN/STAFF |
| is_active | BOOLEAN | NN, DEFAULT TRUE |
| created_at | TIMESTAMPTZ | NN, DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NN, DEFAULT NOW() |

### 3.2 categories

Menyimpan kategori yang digunakan untuk mengelompokkan produk.

| Kolom | Tipe Data | Aturan |
|---|---|---|
| id | UUID | PK, NN, DEFAULT gen_random_uuid() |
| name | VARCHAR(100) | NN, UK |
| description | TEXT | NULL |
| created_at | TIMESTAMPTZ | NN, DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NN, DEFAULT NOW() |

### 3.3 products

Menyimpan informasi produk, harga, stok, dan kategori produk.

| Kolom | Tipe Data | Aturan |
|---|---|---|
| id | UUID | PK, NN, DEFAULT gen_random_uuid() |
| category_id | UUID | FK, NN |
| name | VARCHAR(150) | NN, UK |
| unit | VARCHAR(30) | NN |
| price | NUMERIC(12,2) | NN, DEFAULT 0 |
| stock | INTEGER | NN, DEFAULT 0 |
| minimum_stock | INTEGER | NN, DEFAULT 0 |
| is_active | BOOLEAN | NN, DEFAULT TRUE |
| created_at | TIMESTAMPTZ | NN, DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NN, DEFAULT NOW() |

### 3.4 payment_methods

Menyimpan metode pembayaran yang tersedia dalam aplikasi.

| Kolom | Tipe Data | Aturan |
|---|---|---|
| id | UUID | PK, NN, DEFAULT gen_random_uuid() |
| name | VARCHAR(100) | NN, UK |
| description | TEXT | NULL |
| is_active | BOOLEAN | NN, DEFAULT TRUE |
| created_at | TIMESTAMPTZ | NN, DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NN, DEFAULT NOW() |

### 3.5 purchases

Menyimpan informasi utama transaksi pembelian.

| Kolom | Tipe Data | Aturan |
|---|---|---|
| id | UUID | PK, NN, DEFAULT gen_random_uuid() |
| purchase_number | VARCHAR(30) | NN, UK |
| user_id | UUID | FK, NN |
| payment_method_id | UUID | FK, NN |
| total_amount | NUMERIC(12,2) | NN, DEFAULT 0 |
| status | VARCHAR(20) | NN, DEFAULT 'PENDING' |
| purchase_date | TIMESTAMPTZ | NN, DEFAULT NOW() |
| created_at | TIMESTAMPTZ | NN, DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NN, DEFAULT NOW() |

Domain status:
- PENDING
- COMPLETED
- CANCELLED

### 3.6 purchase_items

Menyimpan rincian produk yang terdapat dalam transaksi pembelian.

| Kolom | Tipe Data | Aturan |
|---|---|---|
| id | UUID | PK, NN, DEFAULT gen_random_uuid() |
| purchase_id | UUID | FK, NN |
| product_id | UUID | FK, NN |
| quantity | INTEGER | NN |
| unit_price | NUMERIC(12,2) | NN |
| subtotal | NUMERIC(12,2) | NN |
| created_at | TIMESTAMPTZ | NN, DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NN, DEFAULT NOW() |

Kombinasi `purchase_id` dan `product_id` memiliki Unique Constraint untuk mencegah produk yang sama dicatat lebih dari sekali dalam satu transaksi.

Perhitungan subtotal:

`subtotal = quantity × unit_price`

### 3.7 stock_movements

Menyimpan riwayat perubahan stok produk, termasuk stok sebelum dan sesudah perubahan.

| Kolom | Tipe Data | Aturan |
|---|---|---|
| id | UUID | PK, NN, DEFAULT gen_random_uuid() |
| product_id | UUID | FK, NN |
| user_id | UUID | FK, NN |
| purchase_id | UUID | FK, NULL |
| movement_type | VARCHAR(20) | NN |
| quantity | INTEGER | NN |
| notes | TEXT | NULL |
| created_at | TIMESTAMPTZ | NN, DEFAULT NOW() |
| stock_before | INTEGER | NN, DEFAULT 0 |
| stock_after | INTEGER | NN, DEFAULT 0 |

Domain movement_type:
- INITIAL
- IN
- OUT
- ADJUSTMENT

Aturan perhitungan stok:

| Movement Type | Perhitungan |
|---|---|
| INITIAL | stock_after = stock_before + quantity |
| IN | stock_after = stock_before + quantity |
| OUT | stock_after = stock_before - quantity |
| ADJUSTMENT | stock_after = stock_before + quantity |

Nilai quantity harus positif untuk INITIAL, IN, dan OUT. Untuk ADJUSTMENT, nilainya harus tidak sama dengan nol dan dapat bernilai positif maupun negatif.

### 3.8 revoked_tokens

Menyimpan identitas unik token JWT (`jti`) yang telah dicabut saat pengguna logout atau sesi dibatalkan sebelum masa berlakunya habis.

| Kolom | Tipe Data | Aturan |
|---|---|---|
| jti | UUID | PK, NN |
| user_id | UUID | FK, NN |
| expires_at | TIMESTAMPTZ | NN |
| revoked_at | TIMESTAMPTZ | NN, DEFAULT NOW() |

## 4. Relasi Antar Tabel

| No. | Tabel Asal | Kolom FK | Tabel Tujuan | Kardinalitas |
|---:|---|---|---|---|
| 1 | products | category_id | categories | N:1 |
| 2 | purchases | user_id | users | N:1 |
| 3 | purchases | payment_method_id | payment_methods | N:1 |
| 4 | purchase_items | purchase_id | purchases | N:1 |
| 5 | purchase_items | product_id | products | N:1 |
| 6 | stock_movements | product_id | products | N:1 |
| 7 | stock_movements | user_id | users | N:1 |
| 8 | stock_movements | purchase_id | purchases | N:1, opsional |
| 9 | revoked_tokens | user_id | users | N:1 |

Foreign Key pada tabel operasional (1–8) menggunakan `ON DELETE RESTRICT`, sedangkan `revoked_tokens.user_id` menggunakan `ON DELETE CASCADE` (atau `RESTRICT` sesuai kebijakan retensi sesi). Aturan `ON UPDATE` menggunakan default PostgreSQL, yaitu `NO ACTION`.

## 5. Constraint dan Integritas Data

### 5.1 Primary Key

Seluruh tabel menggunakan kolom bertipe UUID sebagai Primary Key (`id` pada tabel 1–7 dan `jti` pada tabel `revoked_tokens`).

### 5.2 Unique Constraint

| Tabel | Constraint | Kolom |
|---|---|---|
| users | users_email_key | email |
| categories | categories_name_unique | name |
| payment_methods | uq_payment_methods_name | name |
| products | uq_products_name | name |
| purchases | uq_purchases_number | purchase_number |
| purchase_items | uq_purchase_items_product | purchase_id, product_id |

### 5.3 Check Constraint

| Tabel | Constraint | Aturan |
|---|---|---|
| users | users_role_check | Role hanya ADMIN atau STAFF |
| categories | categories_name_not_empty | Nama tidak boleh kosong |
| payment_methods | chk_payment_methods_name | Nama tidak boleh kosong |
| products | products_name_not_empty | Nama tidak boleh kosong |
| products | products_unit_not_empty | Unit tidak boleh kosong |
| products | products_price_non_negative | Harga minimal 0 |
| products | products_stock_non_negative | Stok minimal 0 |
| products | products_minimum_stock_non_negative | Minimum stok minimal 0 |
| purchases | chk_purchases_total_amount | Total transaksi minimal 0 |
| purchases | chk_purchases_status | Status sesuai domain |
| purchase_items | chk_purchase_items_quantity | Kuantitas harus lebih dari 0 |
| purchase_items | chk_purchase_items_unit_price | Harga satuan minimal 0 |
| purchase_items | chk_purchase_items_subtotal | Subtotal minimal 0 |
| purchase_items | chk_purchase_items_subtotal_calculation | Subtotal sesuai perhitungan |
| stock_movements | chk_stock_movements_type | Jenis pergerakan sesuai domain |
| stock_movements | chk_stock_movements_quantity | Kuantitas sesuai jenis pergerakan |
| stock_movements | chk_stock_movements_stock | Konsistensi stok sebelum dan sesudah |

## 6. Indexing Strategy

Database memiliki 30 index (27 index dari migration 001–009 serta 3 index dari migration 010: `revoked_tokens_pkey`, `idx_revoked_tokens_user_id`, dan `idx_revoked_tokens_expires_at`).

Index tambahan yang didefinisikan dalam migration:

| Tabel | Index |
|---|---|
| purchases | idx_purchases_user_id |
| purchases | idx_purchases_payment_method_id |
| purchases | idx_purchases_status |
| purchases | idx_purchases_purchase_date |
| purchase_items | idx_purchase_items_purchase_id |
| purchase_items | idx_purchase_items_product_id |
| stock_movements | idx_stock_movements_product_id |
| stock_movements | idx_stock_movements_user_id |
| stock_movements | idx_stock_movements_purchase_id |
| stock_movements | idx_stock_movements_created_at |
| stock_movements | idx_stock_movements_type |
| stock_movements | idx_stock_movements_product_created_at |
| products | idx_products_category_id |
| products | idx_products_is_active |
| revoked_tokens | idx_revoked_tokens_user_id |
| revoked_tokens | idx_revoked_tokens_expires_at |

Index tambahan tersebut mendukung pencarian dan pengambilan data berdasarkan relasi, status, kategori, tanggal transaksi, riwayat pergerakan stok, serta validasi dan pembersihan token yang kedaluwarsa.

## 7. Migration History

| Migration | Deskripsi |
|---|---|
| 001 | Membuat tabel users |
| 002 | Membuat tabel categories |
| 003 | Membuat tabel products |
| 004 | Membuat tabel payment_methods |
| 005 | Membuat tabel purchases |
| 006 | Membuat tabel purchase_items |
| 007 | Membuat tabel stock_movements |
| 008 | Menambahkan stock_before, stock_after, dan validasi konsistensi stok |
| 009 | Menambahkan Unique Constraint nama produk dan index tambahan |
| 010 | Membuat tabel revoked_tokens untuk pencabutan sesi JWT |

Migration dijalankan secara berurutan dari 001 sampai 010.

## 8. Status Verifikasi

Struktur database telah direkonstruksi dan diverifikasi menggunakan Neon PostgreSQL 18.7.

Hasil audit:
- 8 tabel.
- 60 kolom.
- 8 Primary Key.
- 6 Unique Constraint.
- 9 Foreign Key.
- 17 Check Constraint.
- 30 Index.

Pengujian integritas dilakukan melalui 12 skenario manual yang mencakup UNIQUE, CHECK, FOREIGN KEY, dan Stock Movement. Seluruh skenario menghasilkan PASS.

Setelah pengujian, seluruh tabel kembali kosong melalui penggunaan transaksi BEGIN dan ROLLBACK.

## 9. Catatan Implementasi

1. Database pengujian dipisahkan dari database utama.
2. Migration dijalankan secara berurutan.
3. Perubahan struktur harus dibuat dalam migration baru.
4. Connection string disimpan melalui environment variable dan tidak dimasukkan ke repository publik.
5. Validasi pada database tetap diperlukan meskipun backend juga menerapkan validasi input.
6. Perubahan stok melalui aplikasi harus dikelola secara konsisten dalam transaksi database.
7. Pembersihan berkala (*cleanup*) dapat dilakukan pada tabel `revoked_tokens` untuk menghapus entri dengan `expires_at < NOW()`.