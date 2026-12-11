-- Dış sıcaklığın mevsim profili; BAHAR önceki sabit eğridir (6…18 °C).
ALTER TABLE simulation_settings
    ADD COLUMN outdoor_profile VARCHAR(10) NOT NULL DEFAULT 'BAHAR'
        CHECK (outdoor_profile IN ('KIS', 'BAHAR', 'YAZ', 'SONBAHAR'));
