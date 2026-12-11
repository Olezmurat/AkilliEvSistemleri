package com.homepilot.simulation;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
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
                .query((rs, n) ->
                        new SimulationSettings(rs.getInt("speed"), rs.getBoolean("paused")))
                .single();
    }

    public Optional<Instant> loadSimTime() {
        return jdbc.sql("select sim_time from simulation_settings where id = 1")
                .query((rs, n) ->
                        Optional.ofNullable(rs.getTimestamp("sim_time")).map(Timestamp::toInstant))
                .single();
    }

    public void saveSimTime(Instant t) {
        jdbc.sql("update simulation_settings set sim_time = :t where id = 1")
                .param("t", Timestamp.from(t))
                .update();
    }

    public void save(SimulationSettings s) {
        jdbc.sql("update simulation_settings set speed = :speed, paused = :paused where id = 1")
                .param("speed", s.speed())
                .param("paused", s.paused())
                .update();
    }
}
