package com.homepilot.maintenance;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.IntegrationTest;
import com.homepilot.simulation.SimClock;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

class RetentionJobTest extends IntegrationTest {

    @Autowired RetentionJob job;
    @Autowired JdbcClient jdbc;
    @Autowired SimClock clock;

    @Test
    void retentionDeletesOnlyOldRows() {
        Instant simNow = Instant.parse("2030-06-01T00:00:00Z");
        clock.set(simNow);
        long sensor = jdbc.sql("select min(id) from sensors").query(Long.class).single();
        long device = jdbc.sql("select min(id) from devices").query(Long.class).single();
        jdbc.sql("delete from sensor_readings").update();
        jdbc.sql("delete from device_events").update();

        insertReading(sensor, simNow.minus(Duration.ofDays(31)));
        insertReading(sensor, simNow.minus(Duration.ofDays(29)));
        insertEvent(device, Instant.now().minus(Duration.ofDays(91)));
        insertEvent(device, Instant.now().minus(Duration.ofDays(89)));

        job.run();

        assertThat(jdbc.sql("select bucket from sensor_readings").query(Timestamp.class).list())
                .singleElement()
                .isEqualTo(Timestamp.from(simNow.minus(Duration.ofDays(29))));
        assertThat(jdbc.sql("select count(*) from device_events").query(Long.class).single())
                .isEqualTo(1);
    }

    void insertReading(long sensor, Instant bucket) {
        jdbc.sql(
                        "insert into sensor_readings (sensor_id, bucket, avg, min, max) values (:s, :b, 1, 1, 1)")
                .param("s", sensor)
                .param("b", Timestamp.from(bucket))
                .update();
    }

    void insertEvent(long device, Instant at) {
        jdbc.sql(
                        "insert into device_events (device_id, actor_type, action, created_at) values (:d, 'SIMULATION', 'X', :t)")
                .param("d", device)
                .param("t", Timestamp.from(at))
                .update();
    }
}
