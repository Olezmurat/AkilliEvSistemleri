package com.homepilot.demo;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.IntegrationTest;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.ObjectMapper;

/** Sunumun başlangıç durumu örnek evle (V2/V3) aynı kalmalı; kopya kayarsa test düşer. */
class DemoStartStateTest extends IntegrationTest {

    @Autowired JdbcClient jdbc;
    @Autowired ObjectMapper mapper;

    @Test
    void startStateMatchesSeed() {
        Map<String, String> devices =
                jdbc
                        .sql("select name, state::text as state from devices")
                        .query((rs, i) -> Map.entry(rs.getString(1), rs.getString(2)))
                        .list()
                        .stream()
                        .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
        assertThat(devices.keySet()).isEqualTo(DemoStartState.DEVICES.keySet());
        devices.forEach((name, state) ->
                assertThat(mapper.readTree(state))
                        .as(name)
                        .isEqualTo(mapper.readTree(DemoStartState.DEVICES.get(name))));

        Map<String, Double> sensors =
                jdbc
                        .sql("select name, last_value from sensors")
                        .query((rs, i) -> Map.entry(rs.getString(1), rs.getDouble(2)))
                        .list()
                        .stream()
                        .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
        assertThat(sensors).isEqualTo(DemoStartState.SENSORS);
    }
}
