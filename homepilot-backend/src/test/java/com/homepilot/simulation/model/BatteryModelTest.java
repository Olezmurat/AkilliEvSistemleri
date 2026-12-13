package com.homepilot.simulation.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

class BatteryModelTest {

    @Test
    void solarSurplusChargesWithLosses() {
        // 2 kW fazla, 1 saat: 2000 Wh × 0,95 = 1900 Wh = %19
        assertThat(BatteryModel.step(50, 3000, 1000, 1)).isCloseTo(69, within(0.01));
    }

    @Test
    void deficitIsCoveredByTheBattery() {
        // 1 kW eksik, 1 saat: 1000 Wh = %10
        assertThat(BatteryModel.step(50, 0, 1000, 1)).isCloseTo(40, within(0.01));
    }

    @Test
    void neverDischargesBelowTheReserve() {
        assertThat(BatteryModel.step(22, 0, 3000, 1)).isEqualTo(BatteryModel.RESERVE_PCT);
        assertThat(BatteryModel.step(15, 0, 3000, 1)).isEqualTo(15);
    }

    @Test
    void inverterLimitsChargeAndDischargePower() {
        // 9,4 kW çekiş (araç şarjı) olsa da en çok 5 kW bataryadan: yarım saatte 2,5 kWh = %25
        assertThat(BatteryModel.step(80, 0, 9400, 0.5)).isCloseTo(55, within(0.01));
    }

    @Test
    void staysWithinZeroAndHundred() {
        assertThat(BatteryModel.step(99, 3200, 0, 2)).isEqualTo(100);
    }
}
