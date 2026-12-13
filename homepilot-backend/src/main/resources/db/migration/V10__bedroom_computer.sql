-- Yatak odasındaki çalışma masasına masaüstü bilgisayar: akıllı priz üzerinden açılıp kapanır.
-- 3D evde masanın üstünde çizilir (ön yüz: adında "Bilgisayar" geçen priz).
INSERT INTO devices (room_id, name, type, state)
SELECT r.id, 'Bilgisayar Prizi', 'PLUG', '{"on":false,"powerW":0,"nominalW":250}'::jsonb
FROM rooms r
WHERE r.name = 'Yatak Odası';
