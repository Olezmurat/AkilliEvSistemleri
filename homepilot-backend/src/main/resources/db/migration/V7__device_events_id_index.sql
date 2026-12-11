-- Olay geçmişi id imleciyle sayfalanır; cihaz süzgeciyle birlikte bu indeks kullanılır.
CREATE INDEX idx_device_events_device_id ON device_events (device_id, id DESC);
