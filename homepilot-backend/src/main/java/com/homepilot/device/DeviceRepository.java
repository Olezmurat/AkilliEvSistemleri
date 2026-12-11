package com.homepilot.device;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

@Repository
public class DeviceRepository {

    private static final String SELECT =
            "select id, room_id, name, type, state::text as state, version, updated_at from devices";

    private final JdbcClient jdbc;
    private final ObjectMapper mapper;

    public DeviceRepository(JdbcClient jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    public List<Device> findAll() {
        return jdbc.sql(SELECT + " order by id").query(this::map).list();
    }

    public Optional<Device> findById(long id) {
        return jdbc.sql(SELECT + " where id = :id").param("id", id).query(this::map).optional();
    }

    /**
     * İyimser kilitleme: yalnızca sürüm eşleşirse günceller. Etkilenen satır sayısını döner (0 =
     * çakışma).
     */
    public int updateState(
            long id, tools.jackson.databind.JsonNode state, int expectedVersion, Instant at) {
        return jdbc.sql(
                        """
                        update devices
                        set state = cast(:state as jsonb), version = version + 1, updated_at = :at
                        where id = :id and version = :expectedVersion\
                        """)
                .param("state", mapper.writeValueAsString(state))
                .param("at", java.sql.Timestamp.from(at))
                .param("id", id)
                .param("expectedVersion", expectedVersion)
                .update();
    }

    private Device map(ResultSet rs, int rowNum) throws SQLException {
        return new Device(
                rs.getLong("id"),
                rs.getLong("room_id"),
                rs.getString("name"),
                DeviceType.valueOf(rs.getString("type")),
                mapper.readTree(rs.getString("state")),
                rs.getInt("version"),
                rs.getTimestamp("updated_at").toInstant());
    }
}
