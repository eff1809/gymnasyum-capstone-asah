CREATE TABLE purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    purchase_number VARCHAR(30) NOT NULL,

    user_id UUID NOT NULL,
    payment_method_id UUID NOT NULL,

    total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,

    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',

    purchase_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_purchases_number
        UNIQUE (purchase_number),

    CONSTRAINT fk_purchases_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_purchases_payment_method
        FOREIGN KEY (payment_method_id)
        REFERENCES payment_methods(id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_purchases_total_amount
        CHECK (total_amount >= 0),

    CONSTRAINT chk_purchases_status
        CHECK (status IN ('PENDING', 'COMPLETED', 'CANCELLED'))
);

CREATE INDEX idx_purchases_user_id
    ON purchases(user_id);

CREATE INDEX idx_purchases_payment_method_id
    ON purchases(payment_method_id);

CREATE INDEX idx_purchases_status
    ON purchases(status);

CREATE INDEX idx_purchases_purchase_date
    ON purchases(purchase_date);
  