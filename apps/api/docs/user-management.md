# User Management

## 1. Overview

User Management merupakan modul backend Gymnasyum POS yang bertanggung jawab atas pengelolaan akun pengguna, termasuk pembuatan akun STAFF, pengambilan informasi pengguna, dan pengaturan status aktivasi akun.

Modul ini menerapkan mekanisme Admin-only Registration untuk membatasi pembuatan akun dan menjaga kontrol akses aplikasi.

## 2. Registration Policy

Sistem tidak menyediakan registrasi publik.

Kebijakan pembuatan akun:

- ADMIN pertama dibuat melalui database seed script.
- ADMIN dapat membuat akun STAFF melalui endpoint manajemen pengguna.
- STAFF tidak memiliki izin untuk membuat akun pengguna lain.
- Pembuatan akun ADMIN tambahan dilakukan melalui mekanisme seed atau SQL khusus, bukan endpoint pembuatan STAFF.

## 3. Roles and Permissions

| Fitur | ADMIN | STAFF |
|---|---|---|
| Login | Ya | Ya |
| Melihat daftar pengguna | Ya | Tidak |
| Melihat detail pengguna | Ya | Tidak |
| Membuat akun STAFF | Ya | Tidak |
| Mengaktifkan akun | Ya | Tidak |
| Menonaktifkan akun | Ya | Tidak |
| Mengelola akun sendiri | Tidak untuk deaktivasi | Tidak |

Seluruh endpoint manajemen pengguna hanya dapat diakses oleh ADMIN yang telah terautentikasi.

## 4. API Endpoints

Base path: `/api/v1/users`

Seluruh endpoint membutuhkan autentikasi menggunakan Bearer Token dan otorisasi ADMIN.

### 4.1 Get All Users

- Method: GET
- Endpoint: `/api/v1/users`
- Authorization: ADMIN

Mengambil seluruh data pengguna.

Response sukses:

    {
      "success": true,
      "data": [
        {
          "id": "user-uuid",
          "name": "Kasir Satu",
          "email": "kasir1@example.com",
          "role": "STAFF",
          "is_active": true,
          "created_at": "2026-12-05T13:31:15.917Z",
          "updated_at": "2026-12-05T13:31:15.917Z"
        }
      ]
    }

### 4.2 Get User By ID

- Method: GET
- Endpoint: `/api/v1/users/:userId`
- Authorization: ADMIN

Mengambil detail pengguna berdasarkan UUID.

Jika pengguna tidak ditemukan:

- HTTP 404
- Code: `USER_NOT_FOUND`

### 4.3 Create STAFF

- Method: POST
- Endpoint: `/api/v1/users`
- Authorization: ADMIN

Request body:

    {
      "name": "Kasir Satu",
      "email": "kasir1@example.com",
      "password": "password123"
    }

Validasi:
- Nama wajib diisi, maksimal 100 karakter.
- Email wajib valid dan maksimal 255 karakter.
- Password minimal 8 karakter dan maksimal 72 karakter.
- Properti tambahan tidak diperbolehkan.

Password disimpan dalam bentuk hash menggunakan bcrypt dengan 12 salt rounds.

Akun STAFF baru secara otomatis dibuat dengan status aktif (`is_active = true`).

Kemungkinan error:
- `VALIDATION_ERROR`: input tidak valid.
- `EMAIL_ALREADY_EXISTS`: email sudah digunakan.

### 4.4 Update User Status

- Method: PATCH
- Endpoint: `/api/v1/users/:userId/status`
- Authorization: ADMIN

Request body:

    {
      "is_active": false
    }

Untuk mengaktifkan kembali akun:

    {
      "is_active": true
    }

Field `is_active` wajib berupa boolean.

Response sukses:

    {
      "success": true,
      "data": {
        "id": "user-uuid",
        "name": "Kasir Satu",
        "email": "kasir1@example.com",
        "role": "STAFF",
        "is_active": false,
        "created_at": "2026-12-05T13:31:15.917Z",
        "updated_at": "2026-12-05T13:44:11.192Z"
      }
    }

## 5. Business Rules

### 5.1 Self-Deactivation Protection

ADMIN tidak diperbolehkan menonaktifkan akunnya sendiri.

Error:
- HTTP 400
- Code: `CANNOT_DISABLE_SELF`

### 5.2 Last Active ADMIN Protection

Sistem harus mempertahankan minimal satu ADMIN aktif.

Jika hanya terdapat satu ADMIN aktif, sistem menolak permintaan penonaktifan akun tersebut.

Error:
- HTTP 400
- Code: `LAST_ACTIVE_ADMIN`

### 5.3 Account Reactivation

ADMIN dapat mengaktifkan kembali akun yang sebelumnya dinonaktifkan, termasuk akun ADMIN.

### 5.4 STAFF Restrictions

STAFF tidak memiliki akses ke endpoint manajemen pengguna.

Akses ditolak melalui middleware otorisasi role ADMIN.

## 6. Database Transaction

Perubahan status pengguna menggunakan PostgreSQL transaction untuk menjaga konsistensi data.

Implementasi menggunakan:

1. `pool.connect()` untuk memperoleh koneksi database.
2. `BEGIN` untuk memulai transaction.
3. `SELECT ... FOR UPDATE` untuk mengunci baris ADMIN aktif.
4. `SELECT ... FOR UPDATE` untuk mengunci akun target.
5. Validasi business rules.
6. `UPDATE` untuk mengubah status akun.
7. `COMMIT` jika seluruh proses berhasil.
8. `ROLLBACK` jika terjadi kesalahan.
9. `client.release()` pada blok `finally`.

Penguncian ADMIN aktif dilakukan secara berurutan berdasarkan ID untuk menjaga konsistensi urutan locking.

Mekanisme ini melindungi pemeriksaan ADMIN aktif terakhir selama perubahan status ADMIN menggunakan transaction dan mekanisme locking yang sama.

## 7. Error Reference

| HTTP Status | Error Code | Keterangan |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Input tidak valid |
| 400 | `CANNOT_DISABLE_SELF` | ADMIN mencoba menonaktifkan dirinya sendiri |
| 400 | `LAST_ACTIVE_ADMIN` | Penonaktifan ADMIN aktif terakhir ditolak |
| 404 | `USER_NOT_FOUND` | Pengguna tidak ditemukan |
| 409 | `EMAIL_ALREADY_EXISTS` | Email sudah digunakan |

Error autentikasi dan otorisasi mengikuti middleware autentikasi dan penanganan error global aplikasi.

## 8. Testing Results

Pengujian aktivasi dan deaktivasi akun dilakukan menggunakan tujuh skenario.

| No. | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| 1 | Menonaktifkan STAFF | Berhasil | `is_active: false` | PASS |
| 2 | Mengaktifkan STAFF | Berhasil | `is_active: true` | PASS |
| 3 | ADMIN menonaktifkan akunnya sendiri | Ditolak | `CANNOT_DISABLE_SELF` | PASS |
| 4 | ADMIN aktif terakhir dinonaktifkan | Ditolak | `CANNOT_DISABLE_SELF` | PASS |
| 5 | ADMIN menonaktifkan ADMIN lain ketika terdapat dua ADMIN aktif | Berhasil | `is_active: false` | PASS |
| 6 | ADMIN aktif tersisa satu lalu mencoba menonaktifkan ADMIN terakhir | Ditolak | `CANNOT_DISABLE_SELF` | PASS |
| 7 | Mengaktifkan kembali ADMIN nonaktif | Berhasil | `is_active: true` | PASS |

Catatan:
- Pada skenario 4 dan 6, penolakan terjadi karena ADMIN mencoba menonaktifkan akunnya sendiri.
- Skenario concurrency tidak termasuk dalam pengujian yang dilaksanakan.
- Pengujian transaction dilakukan melalui pemeriksaan implementasi kode, bukan pengujian concurrent requests.

## 9. Implementation Status

Modul User Management telah mengimplementasikan:

- Admin-only Registration.
- Pembuatan akun STAFF.
- Pengambilan daftar dan detail pengguna.
- Aktivasi dan deaktivasi akun.
- Pembatasan akses berdasarkan role.
- Validasi input menggunakan Joi.
- Password hashing menggunakan bcrypt.
- Perlindungan terhadap deaktivasi akun sendiri.
- Perlindungan terhadap deaktivasi ADMIN aktif terakhir.
- Database transaction dan row locking.

Status: **Implementation and functional testing completed.**