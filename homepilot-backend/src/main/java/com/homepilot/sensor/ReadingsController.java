package com.homepilot.sensor;

import com.homepilot.common.ApiException.BadRequestException;
import com.homepilot.common.ApiException.NotFoundException;
import com.homepilot.sensor.SensorReadingRepository.Point;
import com.homepilot.simulation.HomeState;
import com.homepilot.simulation.SimClock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/sensors/{id}/readings")
public class ReadingsController {

    static final int MAX_POINTS = 360;
    static final Duration MAX_RANGE = Duration.ofDays(31);

    private final HomeState home;
    private final SimClock clock;
    private final SensorReadingRepository readings;

    public ReadingsController(HomeState home, SimClock clock, SensorReadingRepository readings) {
        this.home = home;
        this.clock = clock;
        this.readings = readings;
    }

    /** Varsayılan aralık: simüle zamanda son 24 saat. En fazla 360 nokta döner. */
    @GetMapping
    public List<Point> list(@PathVariable long id,
                            @RequestParam(required = false) Instant from,
                            @RequestParam(required = false) Instant to) {
        home.sensor(id).orElseThrow(() -> new NotFoundException("Sensör bulunamadı"));
        Instant end = to != null ? to : clock.now();
        Instant start = from != null ? from : end.minus(Duration.ofHours(24));
        if (start.isAfter(end)) {
            throw new BadRequestException("Başlangıç bitişten sonra olamaz");
        }
        Duration range = Duration.between(start, end);
        if (range.compareTo(MAX_RANGE) > 0) {
            throw new BadRequestException("En fazla 31 günlük aralık seçilebilir");
        }
        long minutes = Math.max(1, range.toMinutes());
        int step = (int) Math.ceilDiv(minutes, MAX_POINTS);
        return readings.history(id, start, end, step);
    }
}
