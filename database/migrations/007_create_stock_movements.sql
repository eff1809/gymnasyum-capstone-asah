
CREATE TABLE stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    product_id UUID NOT NULL,
    user_id UUID NOT NULL,
    purchase_id UUID,

    movement_type VARCHAR(20) NOT NULL,
    quantity INTEGER NOT NULL,

    notes TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_stock_movements_product
        FOREIGN KEY (product_id)
        REFERENCES products(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_stock_movements_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_stock_movements_purchase
        FOREIGN KEY (purchase_id)
        REFERENCES purchases(id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_stock_movements_type
        CHECK (
            movement_type IN ('IN', 'OUT', 'ADJUSTMENT')
        ),

    CONSTRAINT chk_stock_movements_quantity
        CHECK (
            (movement_type IN ('IN', 'OUT') AND quantity > 0)
            OR
            (movement_type = 'ADJUSTMENT' AND quantity <> 0)
        )
);

CREATE INDEX idx_stock_movements_product_id
    ON stock_movements(product_id);

CREATE INDEX idx_stock_movements_user_id
    ON stock_movements(user_id);

CREATE INDEX idx_stock_movements_purchase_id
    ON stock_movements(purchase_id);

CREATE INDEX idx_stock_movements_created_at
    ON stock_movements(created_at);

CREATE INDEX idx_stock_movements_type
    ON stock_movements(movement_type);
