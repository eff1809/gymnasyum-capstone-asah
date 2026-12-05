# Entity Relationship Diagram (ERD)

## Database Capstone

Database menggunakan PostgreSQL dan terdiri dari tujuh entitas utama: USERS, CATEGORIES, PRODUCTS, PAYMENT_METHODS, PURCHASES, PURCHASE_ITEMS, dan STOCK_MOVEMENTS.

## ER Diagram

Diagram berikut menggambarkan struktur tabel, atribut, Primary Key, Foreign Key, dan kardinalitas relasi antartabel.

```mermaid
erDiagram
    USERS ||--o{ PURCHASES : records
    USERS ||--o{ STOCK_MOVEMENTS : records
    USERS ||--o{ REVOKED_TOKENS : revokes
    CATEGORIES ||--o{ PRODUCTS : categorizes
    PAYMENT_METHODS ||--o{ PURCHASES : uses
    PURCHASES ||--|{ PURCHASE_ITEMS : contains
    PRODUCTS ||--o{ PURCHASE_ITEMS : included_in
    PRODUCTS ||--o{ STOCK_MOVEMENTS : tracks
    PURCHASES o|--o{ STOCK_MOVEMENTS : references
```

## Keterangan

- PK (Primary Key): Identitas unik setiap record.
- FK (Foreign Key): Referensi ke Primary Key pada tabel lain.
- UK (Unique Key): Menjamin nilai atau kombinasi nilai tidak duplikat.
- 1:N: Satu record pada tabel induk dapat berhubungan dengan banyak record pada tabel anak.

## Catatan

Relasi antartabel menggunakan Foreign Key dengan aturan ON DELETE RESTRICT. Relasi PURCHASES dengan STOCK_MOVEMENTS bersifat opsional karena kolom purchase_id pada STOCK_MOVEMENTS memperbolehkan NULL.

Detail atribut dan constraint dapat dilihat pada database-design.md.

## Full Diagram
```mermaid
erDiagram
    USERS {
        UUID id PK
        VARCHAR_100 name
        VARCHAR_255 email UK
        TEXT password_hash
        VARCHAR_20 role
        BOOLEAN is_active
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    CATEGORIES {
        UUID id PK
        VARCHAR_100 name UK
        TEXT description
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    PRODUCTS {
        UUID id PK
        UUID category_id FK
        VARCHAR_150 name UK
        VARCHAR_30 unit
        NUMERIC_12_2 price
        INTEGER stock
        INTEGER minimum_stock
        BOOLEAN is_active
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    PAYMENT_METHODS {
        UUID id PK
        VARCHAR_100 name UK
        TEXT description
        BOOLEAN is_active
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    PURCHASES {
        UUID id PK
        VARCHAR_30 purchase_number UK
        UUID user_id FK
        UUID payment_method_id FK
        NUMERIC_12_2 total_amount
        VARCHAR_20 status
        TIMESTAMPTZ purchase_date
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    PURCHASE_ITEMS {
        UUID id PK
        UUID purchase_id FK
        UUID product_id FK
        INTEGER quantity
        NUMERIC_12_2 unit_price
        NUMERIC_12_2 subtotal
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    STOCK_MOVEMENTS {
        UUID id PK
        UUID product_id FK
        UUID user_id FK
        UUID purchase_id FK
        VARCHAR_20 movement_type
        INTEGER quantity
        TEXT notes
        TIMESTAMPTZ created_at
        INTEGER stock_before
        INTEGER stock_after
    }

    REVOKED_TOKENS {
        UUID jti PK
        UUID user_id FK
        TIMESTAMPTZ expires_at
        TIMESTAMPTZ revoked_at
    }

    USERS ||--o{ PURCHASES : records
    USERS ||--o{ STOCK_MOVEMENTS : records
    USERS ||--o{ REVOKED_TOKENS : revokes
    CATEGORIES ||--o{ PRODUCTS : categorizes
    PAYMENT_METHODS ||--o{ PURCHASES : uses
    PURCHASES ||--|{ PURCHASE_ITEMS : contains
    PRODUCTS ||--o{ PURCHASE_ITEMS : included_in
    PRODUCTS ||--o{ STOCK_MOVEMENTS : tracks
    PURCHASES o|--o{ STOCK_MOVEMENTS : references
```