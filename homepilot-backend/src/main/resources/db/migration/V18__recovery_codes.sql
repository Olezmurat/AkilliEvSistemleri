-- Ev sahibi kurtarma kodları: şifre unutulup evde başka ev sahibi yoksa tek seferlik kodla sıfırlama.
-- Kodların yalnızca BCrypt özeti saklanır; düz hali bir kez, üretildiği anda gösterilir.
CREATE TABLE recovery_codes (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    code_hash  VARCHAR(100) NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX recovery_codes_user_idx ON recovery_codes (user_id);
