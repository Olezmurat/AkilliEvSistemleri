-- Çocuk hesabı (yalnızca kendi odasını kullanır), ev bataryası (yeni BATTERY sensör türü) ve hazır
-- kuralların gerçek kullanıma göre düzeltilmesi.

-- 1) Çocuk rolü: hesabın kullanabileceği oda. Oda silinirse hesap odasız kalır (hiçbir cihazı kullanamaz).
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('OWNER', 'MEMBER', 'CHILD'));
ALTER TABLE users ADD COLUMN room_id BIGINT REFERENCES rooms (id) ON DELETE SET NULL;

-- 2) Ev bataryası: 10 kWh, doluluk yüzde olarak; yarı dolu başlar.
ALTER TABLE sensors DROP CONSTRAINT sensors_type_check;
ALTER TABLE sensors ADD CONSTRAINT sensors_type_check CHECK (type IN (
    'TEMPERATURE', 'HUMIDITY', 'MOTION', 'CONTACT', 'ENERGY', 'SMOKE', 'GAS', 'WATER_LEAK', 'SOLAR', 'BATTERY'));

INSERT INTO sensors (room_id, name, type, unit, last_value)
SELECT r.id, 'Ev Bataryası', 'BATTERY', '%', 60.0 FROM rooms r WHERE r.name = 'Bahçe';

-- Yardımcılar (V5 ile aynı)
CREATE OR REPLACE FUNCTION pg_temp.dev(n TEXT) RETURNS BIGINT AS $$ SELECT id FROM devices WHERE name = n $$ LANGUAGE sql;
CREATE OR REPLACE FUNCTION pg_temp.sen(n TEXT) RETURNS BIGINT AS $$ SELECT id FROM sensors WHERE name = n $$ LANGUAGE sql;
CREATE OR REPLACE FUNCTION pg_temp.cmd(device TEXT, action TEXT, val JSONB) RETURNS JSONB AS $$
    SELECT jsonb_strip_nulls(jsonb_build_object('type', 'DEVICE_COMMAND', 'deviceId', pg_temp.dev(device),
                                                'action', action, 'value', val))
$$ LANGUAGE sql;

-- 3) Var olan kurallar
-- Gündüz her kapı açılışında uyarı gürültüdür; uyarı yalnızca gece anlamlı ve güvenlik gereği açık gelir.
UPDATE automation_rules
SET name = 'Gece giriş kapısı açıldı', enabled = TRUE,
    conditions = '[{"type": "TIME_RANGE", "from": "23:00", "to": "06:00"}]',
    actions = '[{"type": "NOTIFY", "message": "Gece giriş kapısı açıldı", "level": "WARNING"}]'
WHERE name = 'Kapı açıldı';

-- Gece yarısından sonra da kalkan olur: koridor ışığı akşamdan sabaha, gözü almasın diye kısık yanar.
UPDATE automation_rules
SET name = 'Gece koridor ışığı',
    conditions = '[{"type": "TIME_RANGE", "from": "18:00", "to": "07:00"}]',
    actions = jsonb_build_array(pg_temp.cmd('Koridor Lambası', 'SET_BRIGHTNESS', '40'),
                                pg_temp.cmd('Koridor Lambası', 'SET_POWER', 'true'))
WHERE name = 'Akşam koridor ışığı';

-- Dumanda kapının kilidi açılır; kaçış yolu da aydınlansın.
UPDATE automation_rules
SET actions = actions || jsonb_build_array(pg_temp.cmd('Koridor Lambası', 'SET_POWER', 'true'),
                                           pg_temp.cmd('Salon Lambası', 'SET_POWER', 'true'))
WHERE name = 'Duman';

-- 4) Yeni enerji kuralları
INSERT INTO automation_rules (name, enabled, trigger, conditions, actions, cooldown_seconds) VALUES
    -- Batarya rezerve inince 7,4 kW'lık araç şarjı evi şebekeye bırakmasın: şarj durur, haber verilir.
    ('Batarya azaldı, araç şarjı durdu', TRUE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Ev Bataryası'), 'op', 'LT', 'value', 25),
     '[]',
     jsonb_build_array(pg_temp.cmd('Araç Şarj İstasyonu', 'SET_POWER', 'false'),
                       '{"type": "NOTIFY", "message": "Ev bataryası %25''in altına indi, araç şarjı durduruldu", "level": "INFO"}'::jsonb),
     1800),
    -- Öğlen güneş fazlası boşa gitmesin: araç şarjı güneşle çalışır.
    ('Güneş fazlası araca', FALSE,
     jsonb_build_object('type', 'SENSOR_THRESHOLD', 'sensorId', pg_temp.sen('Güneş Paneli'), 'op', 'GT', 'value', 2500),
     '[{"type": "TIME_RANGE", "from": "10:00", "to": "15:00"}]',
     jsonb_build_array(pg_temp.cmd('Araç Şarj İstasyonu', 'SET_POWER', 'true')),
     3600);
