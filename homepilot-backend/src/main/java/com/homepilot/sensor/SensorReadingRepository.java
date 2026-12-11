package com.homepilot.sensor;

import com.homepilot.simulation.ReadingAggregator.Reading;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class SensorReadingRepository {

    private final JdbcTemplate template;
    private final JdbcClient jdbc;

    public SensorReadingRepository(JdbcTemplate template, JdbcClient jdbc) {
        this.template = template;
        this.jdbc = jdbc;
    }

    public record Point(Instant bucket, double avg, double min, double max) {}

    public record EnergyBucket(Instant start, double kwh) {}

    /** [from, to) aralığını {@code stepMinutes} dakikalık kovalara (başlangıç = from) gruplar. */
    public List<Point> history(long sensorId, Instant from, Instant to, int stepMinutes) {
        return jdbc.sql(
                        """
                        select date_bin(make_interval(mins => :step), bucket, :from) as b,
                               avg(avg) as avg, min(min) as min, max(max) as max
                        from sensor_readings
                        where sensor_id = :id and bucket >= :from and bucket < :to
                        group by b order by b\
                        """)
                .param("step", stepMinutes)
                .param("id", sensorId)
                .param("from", Timestamp.from(from))
                .param("to", Timestamp.from(to))
                .query((rs, n) ->
                        new Point(
                                rs.getTimestamp("b").toInstant(),
                                rs.getDouble("avg"),
                                rs.getDouble("min"),
                                rs.getDouble("max")))
                .list();
    }

    /**
     * Dakikalık güç (W) ortalamalarını kWh'e çevirip {@code binHours} saatlik kovalara toplar.
     * Kovalar İstanbul yerel saatine (+03:00) hizalanır.
     */
    public List<EnergyBucket> energy(long sensorId, Instant from, Instant to, int binHours) {
        return jdbc.sql(
                        """
                        select date_bin(make_interval(hours => :h), bucket, timestamptz '2000-01-01 00:00:00+03') as b,
                               sum(avg) / 60.0 / 1000.0 as kwh
                        from sensor_readings
                        where sensor_id = :id and bucket >= :from and bucket < :to
                        group by b order by b\
                        """)
                .param("h", binHours)
                .param("id", sensorId)
                .param("from", Timestamp.from(from))
                .param("to", Timestamp.from(to))
                .query((rs, n) ->
                        new EnergyBucket(rs.getTimestamp("b").toInstant(), rs.getDouble("kwh")))
                .list();
    }

    public int deleteBefore(Instant cutoff) {
        return jdbc.sql("delete from sensor_readings where bucket < :c")
                .param("c", Timestamp.from(cutoff))
                .update();
    }

    /**
     * Dakikalık özetleri yazar; aynı dakika zaten varsa (ör. yeniden başlatma sonrası) min/max
     * birleştirilir.
     */
    public void upsert(List<Reading> readings) {
        if (readings.isEmpty()) {
            return;
        }
        template.batchUpdate(
                """
                insert into sensor_readings (sensor_id, bucket, avg, min, max) values (?, ?, ?, ?, ?)
                on conflict (sensor_id, bucket) do update
                set avg = excluded.avg,
                    min = least(sensor_readings.min, excluded.min),
                    max = greatest(sensor_readings.max, excluded.max)\
                """,
                readings,
                readings.size(),
                (ps, r) -> {
                    ps.setLong(1, r.sensorId());
                    ps.setTimestamp(2, Timestamp.from(r.bucket()));
                    ps.setDouble(3, r.avg());
                    ps.setDouble(4, r.min());
                    ps.setDouble(5, r.max());
                });
    }
}
