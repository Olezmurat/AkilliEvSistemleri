package com.homepilot.sensor;

import com.homepilot.simulation.ReadingAggregator.Reading;
import java.sql.Timestamp;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class SensorReadingRepository {

    private final JdbcTemplate template;

    public SensorReadingRepository(JdbcTemplate template) {
        this.template = template;
    }

    /** Dakikalık özetleri yazar; aynı dakika zaten varsa (ör. yeniden başlatma sonrası) min/max birleştirilir. */
    public void upsert(List<Reading> readings) {
        if (readings.isEmpty()) {
            return;
        }
        template.batchUpdate("""
                        insert into sensor_readings (sensor_id, bucket, avg, min, max) values (?, ?, ?, ?, ?)
                        on conflict (sensor_id, bucket) do update
                        set avg = excluded.avg,
                            min = least(sensor_readings.min, excluded.min),
                            max = greatest(sensor_readings.max, excluded.max)""",
                readings, readings.size(), (ps, r) -> {
                    ps.setLong(1, r.sensorId());
                    ps.setTimestamp(2, Timestamp.from(r.bucket()));
                    ps.setDouble(3, r.avg());
                    ps.setDouble(4, r.min());
                    ps.setDouble(5, r.max());
                });
    }
}
