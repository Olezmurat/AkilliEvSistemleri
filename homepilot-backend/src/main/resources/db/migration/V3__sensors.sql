CREATE TABLE sensors (
    id         BIGSERIAL PRIMARY KEY,
    room_id    BIGINT REFERENCES rooms (id),
    name       VARCHAR(100)     NOT NULL,
    type       VARCHAR(20)      NOT NULL CHECK (type IN ('TEMPERATURE', 'HUMIDITY', 'MOTION', 'CONTACT', 'ENERGY')),
    unit       VARCHAR(10)      NOT NULL,
    last_value DOUBLE PRECISION NOT NULL,
    updated_at TIMESTAMPTZ      NOT NULL DEFAULT now()
);

CREATE INDEX idx_sensors_room ON sensors (room_id);

CREATE TABLE sensor_readings (
    sensor_id BIGINT           NOT NULL REFERENCES sensors (id),
    bucket    TIMESTAMPTZ      NOT NULL,
    avg       DOUBLE PRECISION NOT NULL,
    min       DOUBLE PRECISION NOT NULL,
    max       DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (sensor_id, bucket)
);

CREATE INDEX idx_sensor_readings_bucket ON sensor_readings (bucket);

CREATE TABLE simulation_settings (
    id     INT     PRIMARY KEY CHECK (id = 1),
    speed  INT     NOT NULL CHECK (speed BETWEEN 1 AND 60),
    paused BOOLEAN NOT NULL
);

INSERT INTO simulation_settings (id, speed, paused) VALUES (1, 1, FALSE);

INSERT INTO sensors (room_id, name, type, unit, last_value)
SELECT r.id, s.name, s.type, s.unit, s.value
FROM (VALUES
    (1,  'Salon',       'Salon Sıcaklığı',       'TEMPERATURE', '°C', 21.5),
    (2,  'Salon',       'Salon Nemi',            'HUMIDITY',    '%',  45.0),
    (3,  'Salon',       'Salon Hareket',         'MOTION',      '',   0.0),
    (4,  'Salon',       'Salon Penceresi',       'CONTACT',     '',   0.0),
    (5,  'Mutfak',      'Mutfak Sıcaklığı',      'TEMPERATURE', '°C', 21.0),
    (6,  'Mutfak',      'Mutfak Hareket',        'MOTION',      '',   0.0),
    (7,  'Yatak Odası', 'Yatak Odası Sıcaklığı', 'TEMPERATURE', '°C', 20.5),
    (8,  'Yatak Odası', 'Yatak Odası Nemi',      'HUMIDITY',    '%',  45.0),
    (9,  'Yatak Odası', 'Yatak Odası Hareket',   'MOTION',      '',   0.0),
    (10, 'Yatak Odası', 'Yatak Odası Penceresi', 'CONTACT',     '',   0.0),
    (11, 'Banyo',       'Banyo Sıcaklığı',       'TEMPERATURE', '°C', 22.0),
    (12, 'Banyo',       'Banyo Nemi',            'HUMIDITY',    '%',  55.0),
    (13, 'Koridor',     'Koridor Hareket',       'MOTION',      '',   0.0),
    (14, 'Koridor',     'Giriş Kapısı',          'CONTACT',     '',   0.0),
    (15, NULL,          'Dış Sıcaklık',          'TEMPERATURE', '°C', 8.0),
    (16, NULL,          'Toplam Güç',            'ENERGY',      'W',  80.0)
) AS s (n, room, name, type, unit, value)
LEFT JOIN rooms r ON r.name = s.room
ORDER BY s.n;
