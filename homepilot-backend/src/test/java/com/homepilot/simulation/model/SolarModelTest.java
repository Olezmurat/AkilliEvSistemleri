package com.homepilot.simulation.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.junit.jupiter.api.Test;

class SolarModelTest {

    static final ZoneId IST = ZoneId.of("Europe/Istanbul");

    /** Gürültüsüz: 2·0,5 − 1 = 0 */
    static final Rng MID = () -> 0.5;

    static ZonedDateTime at(int hour, int minute) {
        return ZonedDateTime.of(2026, 12, 13, hour, minute, 0, 0, IST);
    }

    @Test
    void producesNothingAtNight() {
        assertThat(SolarModel.watts(at(2, 0), MID)).isZero();
        assertThat(SolarModel.watts(at(20, 0), MID)).isZero();
    }

    @Test
    void peaksAroundNoon() {
        double noon = SolarModel.watts(at(12, 15), MID);
        assertThat(noon).isCloseTo(SolarModel.PEAK_W, within(1.0));
        assertThat(SolarModel.watts(at(9, 0), MID)).isBetween(0.0, noon);
    }

    @Test
    void cloudsVaryOutputWithinBounds() {
        double high = SolarModel.watts(at(12, 15), () -> 1.0);
        assertThat(high).isLessThanOrEqualTo(SolarModel.PEAK_W * (1 + SolarModel.CLOUD) + 1e-6);
    }
}
