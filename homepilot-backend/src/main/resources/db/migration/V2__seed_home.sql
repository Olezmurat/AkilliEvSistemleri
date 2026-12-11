INSERT INTO rooms (name, sort_order) VALUES
    ('Salon', 1), ('Mutfak', 2), ('Yatak Odası', 3), ('Banyo', 4), ('Koridor', 5);

INSERT INTO devices (room_id, name, type, state)
SELECT r.id, d.name, d.type, d.state::jsonb
FROM (VALUES
    (1,  'Salon',       'Salon Lambası',        'LIGHT',      '{"on":false,"brightness":80}'),
    (2,  'Salon',       'Salon Kliması',        'THERMOSTAT', '{"mode":"OFF","targetTemp":22.0}'),
    (3,  'Salon',       'Salon Perdesi',        'CURTAIN',    '{"position":0}'),
    (4,  'Salon',       'TV Prizi',             'PLUG',       '{"on":false,"powerW":0,"nominalW":120}'),
    (5,  'Mutfak',      'Mutfak Lambası',       'LIGHT',      '{"on":false,"brightness":80}'),
    (6,  'Mutfak',      'Kahve Makinesi Prizi', 'PLUG',       '{"on":false,"powerW":0,"nominalW":1000}'),
    (7,  'Yatak Odası', 'Yatak Odası Lambası',  'LIGHT',      '{"on":false,"brightness":80}'),
    (8,  'Yatak Odası', 'Yatak Odası Kliması',  'THERMOSTAT', '{"mode":"OFF","targetTemp":22.0}'),
    (9,  'Yatak Odası', 'Yatak Odası Perdesi',  'CURTAIN',    '{"position":0}'),
    (10, 'Banyo',       'Banyo Lambası',        'LIGHT',      '{"on":false,"brightness":80}'),
    (11, 'Koridor',     'Koridor Lambası',      'LIGHT',      '{"on":false,"brightness":80}'),
    (12, 'Koridor',     'Giriş Kapısı Kilidi',  'LOCK',       '{"locked":true}')
) AS d (n, room, name, type, state)
JOIN rooms r ON r.name = d.room
ORDER BY d.n;
