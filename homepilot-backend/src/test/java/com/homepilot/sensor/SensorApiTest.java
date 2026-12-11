package com.homepilot.sensor;

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import org.junit.jupiter.api.Test;

class SensorApiTest extends ApiTest {

    @Test
    void listsSixteenSensorsWithHouseWideOnes() throws Exception {
        mvc.perform(get("/api/v1/sensors").session(loginAsOwner()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(16)))
                .andExpect(
                        jsonPath(
                                "$[?(@.roomId == null)].name",
                                containsInAnyOrder("Dış Sıcaklık", "Toplam Güç")))
                .andExpect(jsonPath("$[?(@.name == 'Salon Sıcaklığı')].unit").value("°C"))
                .andExpect(jsonPath("$[?(@.name == 'Salon Sıcaklığı')].value").value(21.5))
                .andExpect(jsonPath("$[?(@.name == 'Toplam Güç')].type").value("ENERGY"));
    }

    @Test
    void roomsIncludeTheirSensors() throws Exception {
        mvc.perform(get("/api/v1/rooms").session(loginAsOwner()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Salon"))
                .andExpect(jsonPath("$[0].sensors", hasSize(4)))
                .andExpect(jsonPath("$[0].sensors[0].roomId").isNumber())
                .andExpect(jsonPath("$[3].name").value("Banyo"))
                .andExpect(jsonPath("$[3].sensors", hasSize(2)))
                .andExpect(jsonPath("$[0].devices", hasSize(4)));
    }

    @Test
    void sensorsRequireLogin() throws Exception {
        mvc.perform(get("/api/v1/sensors")).andExpect(status().isUnauthorized());
    }
}
