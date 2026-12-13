-- Yeni cihaz ve sensör türleri (fırın, makine, vantilatör, robot süpürge; duman, gaz, su kaçağı) ve
-- yatak odasının solundaki çocuk odası.

ALTER TABLE devices DROP CONSTRAINT devices_type_check;
ALTER TABLE devices ADD CONSTRAINT devices_type_check CHECK (type IN (
    'LIGHT', 'THERMOSTAT', 'CURTAIN', 'PLUG', 'LOCK', 'OVEN', 'WASHER', 'FAN', 'VACUUM'));

ALTER TABLE sensors DROP CONSTRAINT sensors_type_check;
ALTER TABLE sensors ADD CONSTRAINT sensors_type_check CHECK (type IN (
    'TEMPERATURE', 'HUMIDITY', 'MOTION', 'CONTACT', 'ENERGY', 'SMOKE', 'GAS', 'WATER_LEAK'));

INSERT INTO rooms (name, sort_order) VALUES ('Çocuk Odası', 6);

INSERT INTO devices (room_id, name, type, state)
SELECT r.id, d.name, d.type, d.state::jsonb
FROM (VALUES
    (1, 'Çocuk Odası Lambası', 'LIGHT',   '{"on":false,"brightness":70}'),
    (2, 'Çocuk Odası Perdesi', 'CURTAIN', '{"position":0}')
) AS d (ord, name, type, state)
JOIN rooms r ON r.name = 'Çocuk Odası'
ORDER BY d.ord;

INSERT INTO sensors (room_id, name, type, unit, last_value)
SELECT r.id, s.name, s.type, s.unit, s.value
FROM (VALUES
    (1, 'Çocuk Odası Sıcaklığı', 'TEMPERATURE', '°C', 21.0),
    (2, 'Çocuk Odası Nemi',      'HUMIDITY',    '%',  45.0),
    (3, 'Çocuk Odası Hareket',   'MOTION',      '',   0.0)
) AS s (ord, name, type, unit, value)
JOIN rooms r ON r.name = 'Çocuk Odası'
ORDER BY s.ord;
