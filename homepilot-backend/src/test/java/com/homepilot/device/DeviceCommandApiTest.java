package com.homepilot.device;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import com.homepilot.simulation.HomeState;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.ResultActions;

class DeviceCommandApiTest extends ApiTest {

    @Autowired JdbcClient jdbc;
    @Autowired HomeState homeState;
    @Autowired DeviceRepository repository;
    @Autowired com.homepilot.sensor.SensorRepository sensorRepository;

    long deviceId(String name) {
        return jdbc.sql("select id from devices where name = :n")
                .param("n", name)
                .query(Long.class)
                .single();
    }

    int version(long id) {
        return jdbc.sql("select version from devices where id = :id")
                .param("id", id)
                .query(Integer.class)
                .single();
    }

    ResultActions command(MockHttpSession s, long id, String body) throws Exception {
        return mvc.perform(
                post("/api/v1/devices/" + id + "/commands")
                        .session(s)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body));
    }

    @Test
    void commandUpdatesStateVersionAndWritesEvent() throws Exception {
        MockHttpSession s = loginAsOwner();
        long id = deviceId("Salon Lambası");
        int before = version(id);
        long events =
                jdbc.sql("select count(*) from device_events where device_id = :id")
                        .param("id", id)
                        .query(Long.class)
                        .single();

        command(s, id, "{\"action\":\"SET_POWER\",\"value\":true}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state.on").value(true))
                .andExpect(jsonPath("$.version").value(before + 1));

        assertThat(version(id)).isEqualTo(before + 1);
        assertThat(
                        jdbc.sql("select count(*) from device_events where device_id = :id")
                                .param("id", id)
                                .query(Long.class)
                                .single())
                .isEqualTo(events + 1);
        assertThat(
                        jdbc.sql(
                                        "select actor_type from device_events where device_id = :id order by id desc limit 1")
                                .param("id", id)
                                .query(String.class)
                                .single())
                .isEqualTo("USER");
        assertThat(homeState.get(id).orElseThrow().state().get("on").asBoolean()).isTrue();
    }

    @Test
    void rejectsInvalidCommands() throws Exception {
        MockHttpSession s = loginAsOwner();
        long id = deviceId("Mutfak Lambası");
        int before = version(id);
        command(s, id, "{\"action\":\"SET_BRIGHTNESS\",\"value\":150}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Parlaklık 0 ile 100 arasında olmalı"));
        command(s, id, "{\"action\":\"LOCK\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Bu cihaz tipi için geçersiz komut"));
        command(s, id, "{\"value\":true}").andExpect(status().isBadRequest());
        command(s, id, "not json").andExpect(status().isBadRequest());
        assertThat(version(id)).isEqualTo(before);
    }

    @Test
    void unknownDeviceCommandReturns404() throws Exception {
        command(loginAsOwner(), 999999, "{\"action\":\"SET_POWER\",\"value\":true}")
                .andExpect(status().isNotFound());
    }

    @Test
    void concurrentCommandsAreSerialized() throws Exception {
        MockHttpSession s = loginAsOwner();
        long id = deviceId("Yatak Odası Lambası");
        int before = version(id);
        var pool = Executors.newFixedThreadPool(8);
        List<Future<Integer>> results = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            int brightness = i * 5;
            Callable<Integer> call =
                    () ->
                            command(
                                            s,
                                            id,
                                            "{\"action\":\"SET_BRIGHTNESS\",\"value\":"
                                                    + brightness
                                                    + "}")
                                    .andReturn()
                                    .getResponse()
                                    .getStatus();
            results.add(pool.submit(call));
        }
        for (Future<Integer> r : results) {
            assertThat(r.get()).isEqualTo(200);
        }
        pool.shutdown();
        assertThat(version(id)).isEqualTo(before + 20);
        assertThat(homeState.get(id).orElseThrow().version()).isEqualTo(before + 20);
    }

    @Test
    void homeStateReloadsFromDatabase() throws Exception {
        MockHttpSession s = loginAsOwner();
        long id = deviceId("Salon Perdesi");
        command(s, id, "{\"action\":\"SET_POSITION\",\"value\":42}").andExpect(status().isOk());

        HomeState reloaded = new HomeState(repository, sensorRepository);
        reloaded.load();
        Device d = reloaded.get(id).orElseThrow();
        assertThat(d.state().get("position").asInt()).isEqualTo(42);
        assertThat(d.version()).isEqualTo(homeState.get(id).orElseThrow().version());
    }

    @Test
    void memberCanSendCommands() throws Exception {
        command(loginAsMember(), deviceId("Giriş Kapısı Kilidi"), "{\"action\":\"UNLOCK\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state.locked").value(false));
    }
}
