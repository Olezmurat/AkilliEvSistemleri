package com.homepilot.simulation;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class SimulationSettingsRepository {

    private final JdbcClient jdbc;

    public SimulationSettingsRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public SimulationSettings load() {
        return jdbc.sql("select speed, paused from simulation_settings where id = 1")
                .query((rs, n) -> new SimulationSettings(rs.getInt("speed"), rs.getBoolean("paused")))
                .single();
    }

    public void save(SimulationSettings s) {
        jdbc.sql("update simulation_settings set speed = :speed, paused = :paused where id = 1")
                .param("speed", s.speed())
                .param("paused", s.paused())
                .update();
    }
}
