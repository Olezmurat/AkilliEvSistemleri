package com.homepilot.event;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Repository
public class DeviceEventRepository {

    private final JdbcClient jdbc;
    private final ObjectMapper mapper;

    public DeviceEventRepository(JdbcClient jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    public void insert(
            long deviceId, ActorType actorType, Long actorId, String action, JsonNode payload) {
        jdbc.sql(
                        """
                        insert into device_events (device_id, actor_type, actor_id, action, payload)
                        values (:deviceId, :actorType, :actorId, :action, cast(:payload as jsonb))\
                        """)
                .param("deviceId", deviceId)
                .param("actorType", actorType.name())
                .param("actorId", actorId)
                .param("action", action)
                .param("payload", payload == null ? null : mapper.writeValueAsString(payload))
                .update();
    }
}
