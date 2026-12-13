-- Çocuk odası güvenliği (gece lambası, pencere sensörü, sıcaklık uyarısı) ve bahçe: güneş paneli üretimi
-- (yeni SOLAR sensör türü), robot çim biçme makinesi, araç şarj istasyonu, bahçe aydınlatması.

ALTER TABLE sensors DROP CONSTRAINT sensors_type_check;
ALTER TABLE sensors ADD CONSTRAINT sensors_type_check CHECK (type IN (
    'TEMPERATURE', 'HUMIDITY', 'MOTION', 'CONTACT', 'ENERGY', 'SMOKE', 'GAS', 'WATER_LEAK', 'SOLAR'));

INSERT INTO rooms (name, sort_order) VALUES ('Bahçe', 7);

INSERT INTO devices (room_id, name, type, state)
SELECT r.id, d.name, d.type, d.state::jsonb
FROM (VALUES
    (1, 'Çocuk Odası', 'Gece Lambası',              'LIGHT',  '{"on":false,"brightness":10}'),
    (2, 'Bahçe',       'Bahçe Aydınlatması',        'LIGHT',  '{"on":false,"brightness":80}'),
    (3, 'Bahçe',       'Robot Çim Biçme Makinesi',  'VACUUM', '{"status":"DOCKED","battery":100,"roomId":null,"roomMin":0}'),
    (4, 'Bahçe',       'Araç Şarj İstasyonu',       'PLUG',   '{"on":false,"powerW":0,"nominalW":7400}')
) AS d (ord, room, name, type, state)
JOIN rooms r ON r.name = d.room
ORDER BY d.ord;

INSERT INTO sensors (room_id, name, type, unit, last_value)
SELECT r.id, s.name, s.type, s.unit, s.value
FROM (VALUES
    (1, 'Çocuk Odası', 'Çocuk Odası Penceresi', 'CONTACT', '',  0.0),
    (2, 'Bahçe',       'Güneş Paneli',          'SOLAR',   'W', 0.0),
    (3, 'Bahçe',       'Bahçe Hareket',         'MOTION',  '',  0.0)
) AS s (ord, room, name, type, unit, value)
JOIN rooms r ON r.name = s.room
ORDER BY s.ord;

-- Yardımcılar (V5 ile aynı)
CREATE OR REPLACE FUNCTION pg_temp.dev(n TEXT) RETURNS BIGINT AS $$ SELECT id FROM devices WHERE name = n $$ LANGUAGE sql;
CREATE OR REPLACE FUNCTION pg_temp.sen(n TEXT) RETURNS BIGINT AS $$ SELECT id FROM sensors WHERE name = n $$ LANGUAGE sql;
CREATE OR REPLACE FUNCTION pg_temp.cmd(device TEXT, action TEXT, val JSONB) RETURNS JSONB AS $$
    SELECT jsonb_strip_nulls(jsonb_build_object('type', 'DEVICE_COMMAND', 'deviceId', pg_temp.dev(device),
                                                'action', action, 'value', val))
$$ LANGUAGE sql;

INSERT INTO automation_rules (name, enabled, trigger, conditions, actions, cooldown_seconds) VALUES
    -- Gece çocuk uyanıp kalkınca oda karanlık kalmasın: gece lambası %10 yanar.
    ('Çocuk odası gece lambası', FALSE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Çocuk Odası Hareket'), 'op', 'GT', 'value', 0.5),
     '[{"type": "TIME_RANGE", "from": "22:00", "to": "07:00"}]',
     jsonb_build_array(pg_temp.cmd('Gece Lambası', 'SET_BRIGHTNESS', '10'),
                       pg_temp.cmd('Gece Lambası', 'SET_POWER', 'true')),
     60),
    -- Güvenlik gereği açık gelir.
    ('Çocuk odası penceresi açıldı', TRUE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Çocuk Odası Penceresi'), 'op', 'GT', 'value', 0.5),
     '[]',
     '[{"type": "NOTIFY", "message": "Çocuk odasının penceresi açıldı", "level": "WARNING"}]',
     600),
    ('Çocuk odası üşüyor', TRUE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Çocuk Odası Sıcaklığı'), 'op', 'LT', 'value', 18),
     '[]',
     '[{"type": "NOTIFY", "message": "Çocuk odası 18 °C''nin altına indi", "level": "INFO"}]',
     1800),
    ('Bahçede hareket, ışıklar yansın', FALSE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Bahçe Hareket'), 'op', 'GT', 'value', 0.5),
     '[{"type": "TIME_RANGE", "from": "18:00", "to": "06:00"}]',
     jsonb_build_array(pg_temp.cmd('Bahçe Aydınlatması', 'SET_POWER', 'true')),
     300);
