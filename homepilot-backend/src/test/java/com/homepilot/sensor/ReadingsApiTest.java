package com.homepilot.sensor;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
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
import org.springframework.mock.web.MockHttpSession;

class ReadingsApiTest extends ApiTest {

    static final Instant NOW = Instant.parse("2030-03-10T12:00:00Z");

    @Autowired JdbcClient jdbc;
    @Autowired SimClock clock;

    long sensorId;
    MockHttpSession session;

    @BeforeEach
    void seed() throws Exception {
        clock.set(NOW);
        sensorId =
                jdbc.sql("select id from sensors where name = 'Salon Sıcaklığı'")
                        .query(Long.class)
                        .single();
        jdbc.sql("delete from sensor_readings where sensor_id = :id")
                .param("id", sensorId)
                .update();
        // Son 7 günün her dakikası için bir satır: 10080 satır
        jdbc.sql(
                        """
                        insert into sensor_readings (sensor_id, bucket, avg, min, max)
                        select :id, g, 20 + (extract(epoch from g)::bigint / 60 % 10), 19, 31
                        from generate_series(:from, :to, interval '1 minute') g\
                        """)
                .param("id", sensorId)
                .param("from", Timestamp.from(NOW.minus(Duration.ofDays(7))))
                .param("to", Timestamp.from(NOW.minus(Duration.ofMinutes(1))))
                .update();
        session = loginAsMember();
    }

    String url(Instant from, Instant to) {
        return "/api/v1/sensors/" + sensorId + "/readings?from=" + from + "&to=" + to;
    }

    @Test
    void downsamplesSevenDaysToAtMost360Points() throws Exception {
        mvc.perform(get(url(NOW.minus(Duration.ofDays(7)), NOW)).session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(lessThanOrEqualTo(360))))
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(300))))
                .andExpect(jsonPath("$[0].min").value(19.0))
                .andExpect(jsonPath("$[0].max").value(31.0))
                .andExpect(jsonPath("$[0].avg").value(Matchers.closeTo(24.5, 0.6)));
    }

    @Test
    void returnsRawMinutesForShortRanges() throws Exception {
        Instant from = NOW.minus(Duration.ofHours(1));
        mvc.perform(get(url(from, NOW)).session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(60)))
                .andExpect(jsonPath("$[0].bucket").value(from.toString()));
    }

    @Test
    void defaultsToLast24SimulatedHours() throws Exception {
        mvc.perform(get("/api/v1/sensors/" + sensorId + "/readings").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(360))); // 1440 dk / 4 dk adım
    }

    @Test
    void rejectsInvalidRanges() throws Exception {
        mvc.perform(get(url(NOW, NOW.minus(Duration.ofHours(1)))).session(session))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Başlangıç bitişten sonra olamaz"));
        mvc.perform(get(url(NOW.minus(Duration.ofDays(32)), NOW)).session(session))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("En fazla 31 günlük aralık seçilebilir"));
    }

    @Test
    void unknownSensorReturns404() throws Exception {
        mvc.perform(get("/api/v1/sensors/99999/readings").session(session))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Sensör bulunamadı"));
    }
}
