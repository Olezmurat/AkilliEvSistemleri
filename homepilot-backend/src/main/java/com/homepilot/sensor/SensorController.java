package com.homepilot.sensor;

import com.homepilot.simulation.HomeState;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/sensors")
public class SensorController {

    private final HomeState home;

    public SensorController(HomeState home) {
        this.home = home;
    }

    @GetMapping
    public List<SensorDto> list() {
        return home.sensors().stream().map(SensorDto::from).toList();
    }
}
