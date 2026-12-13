-- Araç şarjı yalnızca kullanıcının isteğiyle başlar: güneş fazlasıyla kendiliğinden şarj eden kural kaldırıldı.
DELETE FROM automation_rules WHERE name = 'Güneş fazlası araca';
