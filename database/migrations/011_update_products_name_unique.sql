ALTER TABLE public.products
DROP CONSTRAINT IF EXISTS uq_products_name;

CREATE UNIQUE INDEX IF NOT EXISTS uq_products_name_ci
ON public.products (LOWER(name));