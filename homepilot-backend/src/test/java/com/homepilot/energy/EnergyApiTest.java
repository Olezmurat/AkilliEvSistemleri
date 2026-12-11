package com.homepilot.energy;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import com.homepilot.simulation.SimClock;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

class EnergyApiTest extends ApiTest {

    static final Instant NOW = Instant.parse("2030-03-10T12:00:00Z");

    @Autowired JdbcClient jdbc;
    @Autowired SimClock clock;

    @BeforeEach
    void seed() {
        clock.set(NOW);
        long power =
                jdbc.sql("select id from sensors where type = 'ENERGY'").query(Long.class).single();
        jdbc.sql("delete from sensor_readings where sensor_id = :id").param("id", power).update();
        // 09:00–09:59 UTC arası her dakika 1000 W → 1,0 kWh; ayrıca 8 gün önce sayılmaması gereken
        // bir satır
        jdbc.sql(
                        """
                        insert into sensor_readings (sensor_id, bucket, avg, min, max)
                        select :id, g, 1000, 1000, 1000 from generate_series(:from, :to, interval '1 minute') g\
                        """)
                .param("id", power)
                .param("from", Timestamp.from(Instant.parse("2030-03-10T09:00:00Z")))
                .param("to", Timestamp.from(Instant.parse("2030-03-10T09:59:00Z")))
                .update();
        jdbc.sql(
                        "insert into sensor_readings (sensor_id, bucket, avg, min, max) values (:id, :b, 5000, 5000, 5000)")
                .param("id", power)
                .param("b", Timestamp.from(NOW.minus(Duration.ofDays(8))))
                .update();
    }

    @Test
    void energyDaySumsKwhPerHour() throws Exception {
        mvc.perform(get("/api/v1/energy/summary?period=day").session(loginAsMember()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.period").value("day"))
                .andExpect(jsonPath("$.totalKwh").value(Matchers.closeTo(1.0, 1e-9)))
                .andExpect(jsonPath("$.buckets.length()").value(1))
                .andExpect(jsonPath("$.buckets[0].start").value("2030-03-10T09:00:00Z"))
                .andExpect(jsonPath("$.buckets[0].kwh").value(Matchers.closeTo(1.0, 1e-9)));
    }

    @Test
    void energyWeekGroupsByLocalDay() throws Exception {
        mvc.perform(get("/api/v1/energy/summary?period=week").session(loginAsMember()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalKwh").value(Matchers.closeTo(1.0, 1e-9)))
                // İstanbul gün başlangıcı: 2030-03-10T00:00+03:00
                .andExpect(jsonPath("$.buckets[0].start").value("2030-03-09T21:00:00Z"));
    }

    @Test
    void rejectsUnknownPeriod() throws Exception {
        mvc.perform(get("/api/v1/energy/summary?period=year").session(loginAsMember()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Geçersiz dönem: day veya week olmalı"));
    }
}
