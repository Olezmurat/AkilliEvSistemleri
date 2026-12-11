package com.homepilot.simulation;

import com.homepilot.simulation.model.OutdoorProfile;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** Simülasyon hızı (1–60×), duraklatma durumu ve dış sıcaklığın mevsim profili. */
public record SimulationSettings(
        @Min(1) @Max(60) int speed,
        boolean paused,
        @NotNull(message = "Dış sıcaklık profili seçilmeli") OutdoorProfile outdoorProfile) {

    /** Profili belirtmeyen iç kullanım (testler, varsayılan): BAHAR. */
    public SimulationSettings(int speed, boolean paused) {
        this(speed, paused, OutdoorProfile.BAHAR);
    }
}
