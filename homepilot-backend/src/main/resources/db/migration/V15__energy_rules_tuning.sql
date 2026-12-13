-- V14'teki iki enerji kuralının düzeltmesi.

CREATE OR REPLACE FUNCTION pg_temp.sen(n TEXT) RETURNS BIGINT AS $$ SELECT id FROM sensors WHERE name = n $$ LANGUAGE sql;

-- Batarya zaten %20 rezervin altına inmez; gece araç şarjını kesmek anlamsız (araç geceleri şebekeden dolar).
-- Kural yalnızca akşam tüketim saatlerinde bataryayı eve saklar ve diğer konfor/enerji kuralları gibi kapalı gelir.
UPDATE automation_rules
SET enabled = FALSE,
    conditions = '[{"type": "TIME_RANGE", "from": "17:00", "to": "22:00"}]'
WHERE name = 'Batarya azaldı, araç şarjı durdu';

-- 7,4 kW'lık şarj, en çok ≈3,2 kW üreten panelden fazlasını çeker; batarya dolu değilse onu boşaltır.
-- Araç ancak batarya neredeyse doluyken güneş fazlasıyla şarj edilir.
UPDATE automation_rules
SET conditions = jsonb_build_array(
        '{"type": "TIME_RANGE", "from": "10:00", "to": "15:00"}'::jsonb,
        jsonb_build_object('type', 'SENSOR_COMPARE', 'sensorId', pg_temp.sen('Ev Bataryası'), 'op', 'GT', 'value', 90))
WHERE name = 'Güneş fazlası araca';
