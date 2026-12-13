-- Yeni cihazlar (fırın, bulaşık ve çamaşır makinesi, tavan vantilatörü, robot süpürge, priz
-- cihazları), buzdolabı ve alarm sensörleri, alarm kuralları.

INSERT INTO devices (room_id, name, type, state)
SELECT r.id, d.name, d.type, d.state::jsonb
FROM (VALUES
    (1,  'Mutfak', 'Davlumbaz',         'PLUG',   '{"on":false,"powerW":0,"nominalW":120}'),
    (2,  'Mutfak', 'Buzdolabı',         'PLUG',   '{"on":true,"powerW":150,"nominalW":150}'),
    (3,  'Mutfak', 'Fırın',             'OVEN',   '{"on":false,"targetTemp":180,"currentTemp":21}'),
    (4,  'Mutfak', 'Bulaşık Makinesi',  'WASHER', '{"running":false,"program":"ECO","remainingMin":0}'),
    (5,  'Salon',  'Akıllı Hoparlör',   'PLUG',   '{"on":false,"powerW":0,"nominalW":15}'),
    (6,  'Salon',  'Tavan Vantilatörü', 'FAN',    '{"on":false,"speed":2}'),
    (7,  'Salon',  'Robot Süpürge',     'VACUUM', '{"status":"DOCKED","battery":100,"roomId":null,"roomMin":0}'),
    (8,  'Banyo',  'Termosifon',        'PLUG',   '{"on":false,"powerW":0,"nominalW":2000}'),
    (9,  'Banyo',  'Havlupan',          'PLUG',   '{"on":false,"powerW":0,"nominalW":300}'),
    (10, 'Banyo',  'Çamaşır Makinesi',  'WASHER', '{"running":false,"program":"NORMAL","remainingMin":0}')
) AS d (ord, room, name, type, state)
JOIN rooms r ON r.name = d.room
ORDER BY d.ord;

INSERT INTO sensors (room_id, name, type, unit, last_value)
SELECT r.id, s.name, s.type, s.unit, s.value
FROM (VALUES
    (1, 'Mutfak',  'Buzdolabı Sıcaklığı', 'TEMPERATURE', '°C', 4.0),
    (2, 'Mutfak',  'Buzdolabı Kapısı',    'CONTACT',     '',   0.0),
    (3, 'Mutfak',  'Gaz Dedektörü',       'GAS',         '',   0.0),
    (4, 'Koridor', 'Duman Dedektörü',     'SMOKE',       '',   0.0),
    (5, 'Banyo',   'Su Kaçak Sensörü',    'WATER_LEAK',  '',   0.0)
) AS s (ord, room, name, type, unit, value)
JOIN rooms r ON r.name = s.room
ORDER BY s.ord;

-- Yardımcılar (V5 ile aynı): ada göre cihaz/sensör kimliği ve DEVICE_COMMAND aksiyonu
CREATE OR REPLACE FUNCTION pg_temp.dev(n TEXT) RETURNS BIGINT AS $$ SELECT id FROM devices WHERE name = n $$ LANGUAGE sql;
CREATE OR REPLACE FUNCTION pg_temp.sen(n TEXT) RETURNS BIGINT AS $$ SELECT id FROM sensors WHERE name = n $$ LANGUAGE sql;
CREATE OR REPLACE FUNCTION pg_temp.cmd(device TEXT, action TEXT, val JSONB) RETURNS JSONB AS $$
    SELECT jsonb_strip_nulls(jsonb_build_object('type', 'DEVICE_COMMAND', 'deviceId', pg_temp.dev(device),
                                                'action', action, 'value', val))
$$ LANGUAGE sql;

-- Alarm kuralları: güvenlik gereği açık gelir.
INSERT INTO automation_rules (name, enabled, trigger, conditions, actions, cooldown_seconds) VALUES
    ('Gaz kaçağı', TRUE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Gaz Dedektörü'), 'op', 'GT', 'value', 0.5),
     '[]',
     jsonb_build_array('{"type": "NOTIFY", "message": "Mutfakta gaz algılandı", "level": "WARNING"}'::jsonb,
                       pg_temp.cmd('Fırın', 'SET_POWER', 'false')),
     300),
    ('Duman', TRUE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Duman Dedektörü'), 'op', 'GT', 'value', 0.5),
     '[]',
     jsonb_build_array('{"type": "NOTIFY", "message": "Koridorda duman algılandı", "level": "WARNING"}'::jsonb,
                       pg_temp.cmd('Giriş Kapısı Kilidi', 'UNLOCK', NULL)),
     300),
    ('Su kaçağı', TRUE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Su Kaçak Sensörü'), 'op', 'GT', 'value', 0.5),
     '[]',
     '[{"type": "NOTIFY", "message": "Banyoda su kaçağı", "level": "WARNING"}]',
     300),
    -- Kapı uzun süre açık kalırsa iç sıcaklık 8 °C'yi geçer (dakikada ≈0,6 °C); kısa açılışlar uyarmaz.
    ('Buzdolabı ısındı', TRUE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Buzdolabı Sıcaklığı'), 'op', 'GT', 'value', 8),
     '[]',
     '[{"type": "NOTIFY", "message": "Buzdolabı ısındı, kapısı açık kalmış olabilir", "level": "WARNING"}]',
     600);
