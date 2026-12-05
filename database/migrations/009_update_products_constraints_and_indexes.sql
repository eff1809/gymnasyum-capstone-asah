-- 1. Menambah konstrain unik untuk nama produk
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'uq_products_name'
          AND conrelid = 'public.products'::regclass
    ) THEN
        ALTER TABLE public.products
        ADD CONSTRAINT uq_products_name UNIQUE (name);
    END IF;
END $$;

-- 2. Menambah index untuk kategori id
CREATE INDEX IF NOT EXISTS idx_products_category_id
ON public.products(category_id);

-- 3. Menambah index untuk yang aktif
CREATE INDEX IF NOT EXISTS idx_products_is_active
ON public.products(is_active);