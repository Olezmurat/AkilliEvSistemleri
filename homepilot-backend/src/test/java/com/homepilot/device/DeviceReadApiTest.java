package com.homepilot.device;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class DeviceReadApiTest extends ApiTest {

    @Test
    void roomsAreOrderedWithDevices() throws Exception {
        MockHttpSession s = loginAsOwner();
        mvc.perform(get("/api/v1/rooms").session(s))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(7)))
                .andExpect(jsonPath("$[0].name").value("Salon"))
                .andExpect(jsonPath("$[0].devices", hasSize(7)))
                .andExpect(jsonPath("$[0].devices[0].name").value("Salon Lambası"))
                .andExpect(jsonPath("$[0].devices[0].type").value("LIGHT"))
                .andExpect(jsonPath("$[0].devices[0].state.brightness").isNumber())
                .andExpect(jsonPath("$[4].name").value("Koridor"))
                .andExpect(jsonPath("$[5].name").value("Çocuk Odası"))
                .andExpect(jsonPath("$[5].devices", hasSize(3)))
                .andExpect(jsonPath("$[6].name").value("Bahçe"))
                .andExpect(jsonPath("$[6].devices", hasSize(3)));
    }

    @Test
    void filterDevicesByRoom() throws Exception {
        MockHttpSession s = loginAsOwner();
        long mutfakId = roomId(s, 1);
        mvc.perform(get("/api/v1/devices").param("roomId", String.valueOf(mutfakId)).session(s))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(6)))
                .andExpect(jsonPath("$[*].roomId", everyItem(is((int) mutfakId))));
        mvc.perform(get("/api/v1/devices").session(s)).andExpect(jsonPath("$", hasSize(29)));
    }

    @Test
    void unknownDeviceReturns404() throws Exception {
        mvc.perform(get("/api/v1/devices/999999").session(loginAsOwner()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Cihaz bulunamadı"));
    }

    @Test
    void devicesRequireLogin() throws Exception {
        mvc.perform(get("/api/v1/devices")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/rooms")).andExpect(status().isUnauthorized());
    }

    private long roomId(MockHttpSession s, int index) throws Exception {
        String json =
                mvc.perform(get("/api/v1/rooms").session(s))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        return ((Number) com.jayway.jsonpath.JsonPath.read(json, "$[" + index + "].id"))
                .longValue();
    }
}
