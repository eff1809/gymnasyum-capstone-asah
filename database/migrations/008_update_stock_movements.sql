
BEGIN;

-- 1. Tambahkan kolom stok sebelum dan sesudah
ALTER TABLE stock_movements
ADD COLUMN stock_before INTEGER NOT NULL DEFAULT 0,
ADD COLUMN stock_after INTEGER NOT NULL DEFAULT 0;

-- 2. Hapus constraint movement type lama
ALTER TABLE stock_movements
DROP CONSTRAINT chk_stock_movements_type;

-- 3. Tambahkan movement type baru
ALTER TABLE stock_movements
ADD CONSTRAINT chk_stock_movements_type
CHECK (
    movement_type IN ('INITIAL', 'IN', 'OUT', 'ADJUSTMENT')
);

-- 4. Perbarui aturan quantity
ALTER TABLE stock_movements
DROP CONSTRAINT chk_stock_movements_quantity;

ALTER TABLE stock_movements
ADD CONSTRAINT chk_stock_movements_quantity
CHECK (
    (movement_type IN ('INITIAL', 'IN', 'OUT') AND quantity > 0)
    OR
    (movement_type = 'ADJUSTMENT' AND quantity <> 0)
);

-- 5. Validasi stok sebelum dan sesudah
ALTER TABLE stock_movements
ADD CONSTRAINT chk_stock_movements_stock
CHECK (
    stock_before >= 0
    AND stock_after >= 0
    AND stock_after = stock_before +
        CASE
            WHEN movement_type IN ('INITIAL', 'IN') THEN quantity
            WHEN movement_type = 'OUT' THEN -quantity
            WHEN movement_type = 'ADJUSTMENT' THEN quantity
        END
);

-- 6. Index komposit untuk histori stok per produk
CREATE INDEX idx_stock_movements_product_created_at
ON stock_movements(product_id, created_at);

COMMIT;