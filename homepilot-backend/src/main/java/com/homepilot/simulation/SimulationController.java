package com.homepilot.simulation;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/simulation")
public class SimulationController {

    private final SimulationTicker ticker;

    public SimulationController(SimulationTicker ticker) {
        this.ticker = ticker;
    }

    @GetMapping
    public SimulationStatus status() {
        return ticker.status();
    }

    @PutMapping
    @PreAuthorize("hasRole('OWNER')")
    public SimulationStatus update(@Valid @RequestBody SimulationSettings settings)
            throws Exception {
        return ticker.updateSettings(settings);
    }
}
