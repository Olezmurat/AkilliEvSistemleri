package com.homepilot.energy;

import com.homepilot.common.ApiException.BadRequestException;
import com.homepilot.common.ApiException.NotFoundException;
import com.homepilot.sensor.Sensor;
import com.homepilot.sensor.SensorReadingRepository;
import com.homepilot.sensor.SensorType;
import com.homepilot.simulation.HomeState;
import com.homepilot.simulation.SimClock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/energy")
public class EnergyController {

    private final HomeState home;
    private final SimClock clock;
    private final SensorReadingRepository readings;

    public EnergyController(HomeState home, SimClock clock, SensorReadingRepository readings) {
        this.home = home;
        this.clock = clock;
        this.readings = readings;
    }

    /** day: son 24 saat, saatlik; week: son 7 gün, günlük (İstanbul günü). Zaman simüle saattir. */
    @GetMapping("/summary")
    public EnergySummary summary(@RequestParam(defaultValue = "day") String period) {
        Duration range;
        int binHours;
        switch (period) {
            case "day" -> {
                range = Duration.ofHours(24);
                binHours = 1;
            }
            case "week" -> {
                range = Duration.ofDays(7);
                binHours = 24;
            }
            default -> throw new BadRequestException("Geçersiz dönem: day veya week olmalı");
        }
        long sensorId =
                home.sensors().stream()
                        .filter(s -> s.type() == SensorType.ENERGY)
                        .map(Sensor::id)
                        .findFirst()
                        .orElseThrow(() -> new NotFoundException("Enerji sensörü bulunamadı"));
        Instant now = clock.now();
        List<EnergySummary.Bucket> buckets =
                readings.energy(sensorId, now.minus(range), now, binHours).stream()
                        .map(b -> new EnergySummary.Bucket(b.start(), b.kwh()))
                        .toList();
        double total = buckets.stream().mapToDouble(EnergySummary.Bucket::kwh).sum();
        return new EnergySummary(period, total, buckets);
    }
}
