package com.homepilot.event;

import com.homepilot.simulation.SimClock;
import java.sql.Timestamp;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Repository
public class DeviceEventRepository {

    private final JdbcClient jdbc;
    private final ObjectMapper mapper;
    private final SimClock clock;

    public DeviceEventRepository(JdbcClient jdbc, ObjectMapper mapper, SimClock clock) {
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.clock = clock;
    }

    public void insert(
            long deviceId, ActorType actorType, Long actorId, String action, JsonNode payload) {
        jdbc.sql(
                        """
                        insert into device_events (device_id, actor_type, actor_id, action, payload, created_at)
                        values (:deviceId, :actorType, :actorId, :action, cast(:payload as jsonb), :createdAt)\
                        """)
                .param("deviceId", deviceId)
                .param("actorType", actorType.name())
                .param("actorId", actorId)
                .param("action", action)
                .param("createdAt", Timestamp.from(clock.now()))
                .param("payload", payload == null ? null : mapper.writeValueAsString(payload))
                .update();
    }

    /**
     * En yeni olaylar önce (id azalan). {@code before} verilirse yalnızca daha küçük id'ler gelir;
     * aynı anda yazılmış olaylarda da sayfalar arasında tekrar veya boşluk olmaz.
     */
    public List<EventDto> page(Long deviceId, Long before, int limit) {
        StringBuilder sql =
                new StringBuilder(
                        """
                        select e.id, e.device_id, d.name as device_name, r.name as room_name,
                               e.actor_type, e.actor_id, e.action, e.payload::text as payload,
                               e.created_at,
                               case e.actor_type
                                   when 'USER' then u.display_name
                                   when 'AUTOMATION' then ar.name
                                   when 'SCENE' then s.name
                               end as actor_name
                        from device_events e
                        join devices d on d.id = e.device_id
                        join rooms r on r.id = d.room_id
                        left join users u on e.actor_type = 'USER' and u.id = e.actor_id
                        left join automation_rules ar on e.actor_type = 'AUTOMATION' and ar.id = e.actor_id
                        left join scenes s on e.actor_type = 'SCENE' and s.id = e.actor_id
                        where true
                        """);
        Map<String, Object> params = new HashMap<>();
        if (deviceId != null) {
            sql.append(" and e.device_id = :deviceId");
            params.put("deviceId", deviceId);
        }
        if (before != null) {
            sql.append(" and e.id < :before");
            params.put("before", before);
        }
        sql.append(" order by e.id desc limit :limit");
        params.put("limit", limit);
        return jdbc.sql(sql.toString())
                .params(params)
                .query((rs, n) -> {
                    String payload = rs.getString("payload");
                    long rawActorId = rs.getLong("actor_id");
                    Long actorId = rs.wasNull() ? null : rawActorId;
                    return new EventDto(
                            rs.getLong("id"),
                            rs.getLong("device_id"),
                            rs.getString("device_name"),
                            rs.getString("room_name"),
                            ActorType.valueOf(rs.getString("actor_type")),
                            actorId,
                            rs.getString("actor_name"),
                            rs.getString("action"),
                            payload == null ? null : mapper.readTree(payload),
                            rs.getTimestamp("created_at").toInstant());
                })
                .list();
    }
}
