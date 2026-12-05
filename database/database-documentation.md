# Database Documentation

Dokumentasi database untuk proyek Capstone. Database menggunakan PostgreSQL dengan Neon sebagai database provider.

Database ini mendukung kebutuhan operasional UMKM, meliputi pengelolaan pengguna, kategori produk, inventaris, transaksi pembelian, metode pembayaran, dan pencatatan pergerakan stok.

## 1. Technology Stack

| Komponen | Teknologi |
|---|---|
| Database Management System | PostgreSQL |
| Database Provider | Neon |
| PostgreSQL Version | 18.7 |
| Database Schema | public |
| Primary Key | UUID |
| Migration Format | SQL |

## 2. Database Structure

Database terdiri dari tujuh tabel utama:

| No. | Table | Description |
|---:|---|---|
| 1 | users | Menyimpan informasi pengguna dan hak akses. |
| 2 | categories | Menyimpan kategori produk. |
| 3 | products | Menyimpan informasi produk dan inventaris. |
| 4 | payment_methods | Menyimpan metode pembayaran. |
| 5 | purchases | Menyimpan informasi transaksi pembelian. |
| 6 | purchase_items | Menyimpan rincian produk dalam transaksi. |
| 7 | stock_movements | Mencatat riwayat perubahan stok produk. |

Untuk melihat struktur tabel dan relasi secara lengkap, silakan merujuk ke [ERD Documentation](docs/erd.md).

## 3. Directory Structure

```text
database/
├── migration/
│   ├── 001_create_users.sql
│   ├── 002_create_categories.sql
│   ├── 003_create_products.sql
│   ├── 004_create_payment_methods.sql
│   ├── 005_create_purchases.sql
│   ├── 006_create_purchase_items.sql
│   ├── 007_create_stock_movements.sql
│   ├── 008_add_stock_tracking.sql
│   └── 009_add_product_constraints.sql
│
├── docs/
│   ├── erd.md
│   ├── database-design.md
│   └── database-audit.md
│
└── README.md
```

Nama file pada struktur migration di atas merupakan contoh penamaan. Sesuaikan dengan nama file SQL yang benar-benar tersedia di repository.

## 4. Migration History

Migration digunakan untuk membangun dan memperbarui struktur database secara bertahap.

| Migration | Description |
|---|---|
| 001 | Create users table |
| 002 | Create categories table |
| 003 | Create products table |
| 004 | Create payment_methods table |
| 005 | Create purchases table |
| 006 | Create purchase_items table |
| 007 | Create stock_movements table |
| 008 | Add stock tracking attributes and constraints |
| 009 | Add product unique constraint and indexes |

Migration harus dijalankan secara berurutan dari 001 hingga 009.

## 5. Database Setup

### 5.1 Prerequisites

Pastikan telah tersedia:

- PostgreSQL-compatible database.
- Neon account atau PostgreSQL server lainnya.
- Akses ke database melalui connection string.
- SQL editor atau PostgreSQL client.

### 5.2 Database Connection

Gunakan connection string dari Neon untuk mengakses database.

Contoh format:

```env
DATABASE_URL=postgresql://username:password@host/database?sslmode=require
```

Simpan konfigurasi koneksi dalam environment variable. Jangan menyimpan connection string yang berisi kredensial ke repository publik.

Untuk lingkungan pengujian, gunakan connection string database pengujian yang terpisah dari database utama.

### 5.3 Running Migrations

1. Buat database kosong pada PostgreSQL.
2. Hubungkan SQL Editor atau PostgreSQL client ke database tersebut.
3. Buka folder `migration/`.
4. Jalankan file SQL berdasarkan urutan nomor migration.
5. Pastikan setiap migration berhasil dijalankan sebelum melanjutkan ke migration berikutnya.
6. Lakukan verifikasi struktur database setelah seluruh migration selesai.

Urutan pelaksanaan:

```text
001 → 002 → 003 → 004 → 005
    → 006 → 007 → 008 → 009
```

**Important:** Migration yang sudah dijalankan tidak boleh dieksekusi ulang secara sembarangan. Beberapa perintah SQL tidak dirancang untuk dijalankan berulang kali.

## 6. Database Design Rules

Beberapa aturan integritas yang diterapkan pada database:

### Primary Key
Seluruh tabel menggunakan UUID sebagai Primary Key dengan default `gen_random_uuid()`.

### Foreign Key
Relasi antartabel menggunakan Foreign Key dengan aturan `ON DELETE RESTRICT`.

### Unique Constraint
Unique Constraint digunakan untuk mencegah duplikasi data penting, seperti email pengguna, nama kategori, nama produk, dan nomor transaksi.

### Check Constraint
Check Constraint digunakan untuk memastikan data memenuhi aturan bisnis, termasuk validasi harga, stok, kuantitas, status transaksi, dan konsistensi pergerakan stok.

### Stock Movement
Perubahan stok dicatat melalui empat jenis pergerakan:

- INITIAL
- IN
- OUT
- ADJUSTMENT

Setiap pergerakan stok menyimpan kondisi stok sebelum dan sesudah perubahan.

## 7. Documentation References

Dokumentasi database tersedia dalam folder `docs/`:

| Document | Description |
|---|---|
| [ERD](docs/erd.md) | Diagram entitas dan relasi antartabel. |
| [Database Design](docs/database-design.md) | Struktur tabel, atribut, relasi, constraint, dan index. |
| [Database Audit](docs/database-audit.md) | Hasil rekonstruksi migration, audit struktur, dan pengujian integritas data. |

## 8. Database Verification

Database telah melalui proses rekonstruksi dan audit pada Neon PostgreSQL 18.7.

Ringkasan hasil verifikasi:

| Verification | Result |
|---|---:|
| Migrations | 9 PASS |
| Tables | 7 PASS |
| Columns | 56 PASS |
| Primary Keys | 7 PASS |
| Unique Constraints | 6 PASS |
| Foreign Keys | 8 PASS |
| Check Constraints | 17 PASS |
| Indexes | 27 PASS |
| Integrity Tests | 12/12 PASS |

Database pengujian juga telah diverifikasi kembali setelah seluruh pengujian selesai. Seluruh tabel memiliki nol record karena transaksi pengujian dibatalkan menggunakan `ROLLBACK`.

Detail hasil pemeriksaan dapat dilihat pada [Database Audit Report](docs/database-audit.md).

## 9. Development Notes

1. Gunakan database pengujian untuk eksperimen dan pengembangan.
2. Jangan menjalankan migration eksperimental langsung pada database utama.
3. Setiap perubahan struktur database harus didokumentasikan melalui migration baru.
4. Jalankan migration sesuai urutan.
5. Simpan kredensial database menggunakan environment variable.
6. Pastikan backend menggunakan database yang sesuai dengan environment yang sedang dijalankan.

---

**Database Documentation — Capstone Project**
