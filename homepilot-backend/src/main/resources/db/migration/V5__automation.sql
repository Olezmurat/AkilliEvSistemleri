CREATE TABLE scenes (
    id         BIGSERIAL PRIMARY KEY,
    name       VARCHAR(100) NOT NULL,
    sort_order INT          NOT NULL,
    actions    JSONB        NOT NULL
);

CREATE TABLE automation_rules (
    id               BIGSERIAL PRIMARY KEY,
    name             VARCHAR(100) NOT NULL,
    enabled          BOOLEAN      NOT NULL DEFAULT TRUE,
    trigger          JSONB        NOT NULL,
    conditions       JSONB        NOT NULL DEFAULT '[]',
    actions          JSONB        NOT NULL,
    cooldown_seconds INT          NOT NULL DEFAULT 0 CHECK (cooldown_seconds BETWEEN 0 AND 86400),
    last_fired_at    TIMESTAMPTZ,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Yardımcılar: ada göre cihaz/sensör kimliği ve DEVICE_COMMAND aksiyonu
CREATE OR REPLACE FUNCTION pg_temp.dev(n TEXT) RETURNS BIGINT AS $$ SELECT id FROM devices WHERE name = n $$ LANGUAGE sql;
CREATE OR REPLACE FUNCTION pg_temp.sen(n TEXT) RETURNS BIGINT AS $$ SELECT id FROM sensors WHERE name = n $$ LANGUAGE sql;
CREATE OR REPLACE FUNCTION pg_temp.cmd(device TEXT, action TEXT, val JSONB) RETURNS JSONB AS $$
    SELECT jsonb_strip_nulls(jsonb_build_object('type', 'DEVICE_COMMAND', 'deviceId', pg_temp.dev(device),
                                                'action', action, 'value', val))
$$ LANGUAGE sql;

INSERT INTO scenes (name, sort_order, actions) VALUES
    ('Eve geldim', 1, jsonb_build_array(
        pg_temp.cmd('Salon Lambası', 'SET_POWER', 'true'),
        pg_temp.cmd('Koridor Lambası', 'SET_POWER', 'true'),
        pg_temp.cmd('Salon Kliması', 'SET_MODE', '"AUTO"'))),
    ('İyi geceler', 2, jsonb_build_array(
        pg_temp.cmd('Salon Lambası', 'SET_POWER', 'false'),
        pg_temp.cmd('Mutfak Lambası', 'SET_POWER', 'false'),
        pg_temp.cmd('Yatak Odası Lambası', 'SET_POWER', 'false'),
        pg_temp.cmd('Banyo Lambası', 'SET_POWER', 'false'),
        pg_temp.cmd('Koridor Lambası', 'SET_POWER', 'false'),
        pg_temp.cmd('Giriş Kapısı Kilidi', 'LOCK', NULL),
        pg_temp.cmd('Yatak Odası Perdesi', 'SET_POSITION', '0'))),
    ('Evden çıkış', 3, jsonb_build_array(
        pg_temp.cmd('Salon Lambası', 'SET_POWER', 'false'),
        pg_temp.cmd('Mutfak Lambası', 'SET_POWER', 'false'),
        pg_temp.cmd('Yatak Odası Lambası', 'SET_POWER', 'false'),
        pg_temp.cmd('Banyo Lambası', 'SET_POWER', 'false'),
        pg_temp.cmd('Koridor Lambası', 'SET_POWER', 'false'),
        pg_temp.cmd('Salon Kliması', 'SET_MODE', '"OFF"'),
        pg_temp.cmd('Yatak Odası Kliması', 'SET_MODE', '"OFF"'),
        pg_temp.cmd('Giriş Kapısı Kilidi', 'LOCK', NULL)));

-- Örnek kurallar: kapalı gelir, ev sahibi açar.
INSERT INTO automation_rules (name, enabled, trigger, conditions, actions, cooldown_seconds) VALUES
    ('Salon çok sıcak', FALSE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Salon Sıcaklığı'), 'op', 'GT', 'value', 26),
     '[{"type": "TIME_RANGE", "from": "08:00", "to": "23:00"}]',
     jsonb_build_array(pg_temp.cmd('Salon Kliması', 'SET_MODE', '"COOL"'),
                       '{"type": "NOTIFY", "message": "Salon 26 °C''yi geçti, klima soğutmaya alındı", "level": "INFO"}'::jsonb),
     600),
    ('Akşam koridor ışığı', FALSE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Koridor Hareket'), 'op', 'GT', 'value', 0.5),
     '[{"type": "TIME_RANGE", "from": "18:00", "to": "23:59"}]',
     jsonb_build_array(pg_temp.cmd('Koridor Lambası', 'SET_POWER', 'true')),
     300),
    ('Kapı açıldı', FALSE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Giriş Kapısı'), 'op', 'GT', 'value', 0.5),
     '[]',
     '[{"type": "NOTIFY", "message": "Giriş kapısı açıldı", "level": "WARNING"}]',
     60);
