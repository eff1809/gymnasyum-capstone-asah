
-- ============================================
-- Migration 010: Create Revoked Tokens
-- Description: Store revoked JWT identifiers
-- ============================================

CREATE TABLE revoked_tokens (
    jti UUID PRIMARY KEY,

    user_id UUID NOT NULL,

    expires_at TIMESTAMPTZ NOT NULL,

    revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_revoked_tokens_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);

-- Index for user-based token lookup
CREATE INDEX idx_revoked_tokens_user_id
    ON revoked_tokens(user_id);

-- Index for expired token cleanup
CREATE INDEX idx_revoked_tokens_expires_at
    ON revoked_tokens(expires_at);