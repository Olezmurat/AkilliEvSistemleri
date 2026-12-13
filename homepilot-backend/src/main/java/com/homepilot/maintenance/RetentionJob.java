package com.homepilot.maintenance;

import com.homepilot.sensor.SensorReadingRepository;
import com.homepilot.simulation.SimClock;
import java.sql.Timestamp;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Her gece eski verileri siler: ölçümler 30 gün, cihaz olayları 90 gün. İkisi de simüle saatle
 * damgalanır, yaş da simüle saate göre hesaplanır.
 */
@Component
public class RetentionJob {

    private static final Logger log = LoggerFactory.getLogger(RetentionJob.class);
    static final Duration READINGS_TTL = Duration.ofDays(30);
    static final Duration EVENTS_TTL = Duration.ofDays(90);

    private final SensorReadingRepository readings;
    private final JdbcClient jdbc;
    private final SimClock clock;

    public RetentionJob(SensorReadingRepository readings, JdbcClient jdbc, SimClock clock) {
        this.readings = readings;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Scheduled(cron = "0 30 3 * * *")
    public void run() {
        int deletedReadings = readings.deleteBefore(clock.now().minus(READINGS_TTL));
        int deletedEvents =
                jdbc.sql("delete from device_events where created_at < :c")
                        .param("c", Timestamp.from(clock.now().minus(EVENTS_TTL)))
                        .update();
        log.info(
                "Veri temizliği: {} ölçüm, {} cihaz olayı silindi", deletedReadings, deletedEvents);
    }
}
