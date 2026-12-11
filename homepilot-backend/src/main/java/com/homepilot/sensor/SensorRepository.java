package com.homepilot.sensor;

import java.sql.Timestamp;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class SensorRepository {

    private final JdbcClient jdbc;
    private final JdbcTemplate template;

    public SensorRepository(JdbcClient jdbc, JdbcTemplate template) {
        this.jdbc = jdbc;
        this.template = template;
    }

    public List<Sensor> findAll() {
        return jdbc.sql(
                        "select id, room_id, name, type, unit, last_value, updated_at from sensors order by id")
                .query((rs, n) ->
                        new Sensor(
                                rs.getLong("id"),
                                rs.getObject("room_id", Long.class),
                                rs.getString("name"),
                                SensorType.valueOf(rs.getString("type")),
                                rs.getString("unit"),
                                rs.getDouble("last_value"),
                                rs.getTimestamp("updated_at").toInstant()))
                .list();
    }

    /** Değişen sensörlerin son değerlerini tek seferde (batch) yazar. */
    public void updateValues(List<Sensor> sensors) {
        if (sensors.isEmpty()) {
            return;
        }
        template.batchUpdate(
                "update sensors set last_value = ?, updated_at = ? where id = ?",
                sensors,
                sensors.size(),
                (ps, s) -> {
                    ps.setDouble(1, s.value());
                    ps.setTimestamp(2, Timestamp.from(s.updatedAt()));
                    ps.setLong(3, s.id());
                });
    }
}
