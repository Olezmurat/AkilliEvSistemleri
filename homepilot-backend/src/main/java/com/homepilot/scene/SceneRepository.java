package com.homepilot.scene;

import com.homepilot.automation.model.Action;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Repository
public class SceneRepository {

    private static final TypeReference<List<Action.DeviceCommand>> ACTIONS =
            new TypeReference<>() {};

    private final JdbcClient jdbc;
    private final ObjectMapper mapper;

    public SceneRepository(JdbcClient jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    public List<Scene> findAll() {
        return jdbc.sql("select id, name, sort_order, actions from scenes order by sort_order, id")
                .query(this::map)
                .list();
    }

    public Optional<Scene> findById(long id) {
        return jdbc.sql("select id, name, sort_order, actions from scenes where id = :id")
                .param("id", id)
                .query(this::map)
                .optional();
    }

    public boolean exists(long id) {
        return jdbc.sql("select exists (select 1 from scenes where id = :id)")
                .param("id", id)
                .query(Boolean.class)
                .single();
    }

    public long insert(String name, List<Action.DeviceCommand> actions) {
        return jdbc.sql(
                        """
                        insert into scenes (name, sort_order, actions)
                        values (:name, (select coalesce(max(sort_order), 0) + 1 from scenes), cast(:actions as jsonb))
                        returning id\
                        """)
                .param("name", name.strip())
                .param("actions", mapper.writerFor(ACTIONS).writeValueAsString(actions))
                .query(Long.class)
                .single();
    }

    public boolean delete(long id) {
        return jdbc.sql("delete from scenes where id = :id").param("id", id).update() == 1;
    }

    private Scene map(ResultSet rs, int n) throws SQLException {
        return new Scene(
                rs.getLong("id"),
                rs.getString("name"),
                rs.getInt("sort_order"),
                mapper.readValue(rs.getString("actions"), ACTIONS));
    }
}
