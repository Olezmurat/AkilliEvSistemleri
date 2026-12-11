package com.homepilot.simulation;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.simulation.ReadingAggregator.Reading;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class ReadingAggregatorTest {

    final ReadingAggregator agg = new ReadingAggregator();
    final Instant t0 = Instant.parse("2026-12-11T09:00:00Z");

    @Test
    void emitsCompletedMinuteWithAvgMinMax() {
        assertThat(agg.record(1, 20.0, t0)).isEmpty();
        assertThat(agg.record(1, 22.0, t0.plusSeconds(20))).isEmpty();
        assertThat(agg.record(1, 24.0, t0.plusSeconds(40))).isEmpty();

        List<Reading> done = agg.record(1, 30.0, t0.plusSeconds(65));

        assertThat(done).containsExactly(new Reading(1, t0, 22.0, 20.0, 24.0));
    }

    @Test
    void sensorsAreAggregatedIndependently() {
        agg.record(1, 10, t0);
        agg.record(2, 50, t0);
        assertThat(agg.record(1, 11, t0.plusSeconds(60)))
                .singleElement()
                .extracting(Reading::sensorId)
                .isEqualTo(1L);
        assertThat(agg.record(2, 51, t0.plusSeconds(60)))
                .singleElement()
                .extracting(Reading::avg)
                .isEqualTo(50.0);
    }

    @Test
    void drainReturnsOpenBuckets() {
        agg.record(1, 10, t0);
        agg.record(2, 20, t0.plusSeconds(5));
        assertThat(agg.drain())
                .containsExactlyInAnyOrder(
                        new Reading(1, t0, 10, 10, 10), new Reading(2, t0, 20, 20, 20));
        assertThat(agg.drain()).isEmpty();
    }
}
