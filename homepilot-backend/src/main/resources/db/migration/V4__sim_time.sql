-- Simüle saat yeniden başlatmada korunur (yoksa saat geriye gider ve kayıtlar çakışır).
ALTER TABLE simulation_settings ADD COLUMN sim_time TIMESTAMPTZ;
