-- "Şifremi unuttum": e-posta yok; istek ev sahibine gider, ev sahibi Ayarlar'dan yeni şifre verir.
-- Yeni şifre yazılınca istek kendiliğinden kapanır.
ALTER TABLE users ADD COLUMN password_reset_requested_at TIMESTAMPTZ;
