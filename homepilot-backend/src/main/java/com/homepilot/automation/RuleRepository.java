package com.homepilot.automation;

import com.homepilot.automation.model.Action;
import com.homepilot.automation.model.Condition;
import com.homepilot.automation.model.Trigger;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Repository
public class RuleRepository {

    private static final String COLUMNS =
            "id, name, enabled, trigger, conditions, actions, cooldown_seconds, last_fired_at";

    private final JdbcClient jdbc;
    private final ObjectMapper mapper;

    public RuleRepository(JdbcClient jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    public List<Rule> findAll() {
        return jdbc.sql("select " + COLUMNS + " from automation_rules order by id")
                .query(this::map)
                .list();
    }

    public Optional<Rule> findById(long id) {
        return jdbc.sql("select " + COLUMNS + " from automation_rules where id = :id")
                .param("id", id)
                .query(this::map)
                .optional();
    }

    public long insert(RuleRequest r) {
        return jdbc.sql(
                        """
                        insert into automation_rules (name, enabled, trigger, conditions, actions, cooldown_seconds)
                        values (:name, :enabled, cast(:trigger as jsonb), cast(:conditions as jsonb),
                                cast(:actions as jsonb), :cooldown)
                        returning id\
                        """)
                .params(params(r))
                .query(Long.class)
                .single();
    }

    /**
     * Ad, tetikleyici, koşullar, aksiyonlar, bekleme ve açık/kapalı durumunu değiştirir; son
     * çalışma korunur.
     */
    public boolean update(long id, RuleRequest r) {
        var p = params(r);
        p.put("id", id);
        return jdbc.sql(
                                """
                                update automation_rules set name = :name, enabled = :enabled, trigger = cast(:trigger as jsonb),
                                       conditions = cast(:conditions as jsonb), actions = cast(:actions as jsonb),
                                       cooldown_seconds = :cooldown
                                where id = :id\
                                """)
                        .params(p)
                        .update()
                == 1;
    }

    public boolean delete(long id) {
        return jdbc.sql("delete from automation_rules where id = :id").param("id", id).update()
                == 1;
    }

    public boolean setEnabled(long id, boolean enabled) {
        return jdbc.sql("update automation_rules set enabled = :e where id = :id")
                        .param("e", enabled)
                        .param("id", id)
                        .update()
                == 1;
    }

    public void markFired(long id, Instant simTime) {
        jdbc.sql("update automation_rules set last_fired_at = :t where id = :id")
                .param("t", Timestamp.from(simTime))
                .param("id", id)
                .update();
    }

    /** Sahne bir kuralın RUN_SCENE aksiyonunda kullanılıyor mu? */
    public boolean referencingScene(long sceneId) {
        return jdbc.sql(
                        """
                        select exists (select 1 from automation_rules
                                       where actions @> cast(:a as jsonb))\
                        """)
                .param("a", "[{\"type\":\"RUN_SCENE\",\"sceneId\":" + sceneId + "}]")
                .query(Boolean.class)
                .single();
    }

    private java.util.Map<String, Object> params(RuleRequest r) {
        var p = new java.util.HashMap<String, Object>();
        p.put("name", r.name().strip());
        p.put("enabled", r.enabled() == null || r.enabled());
        p.put("trigger", mapper.writeValueAsString(r.trigger()));
        p.put(
                "conditions",
                mapper.writerFor(new TypeReference<List<Condition>>() {})
                        .writeValueAsString(r.conditionsOrEmpty()));
        p.put(
                "actions",
                mapper.writerFor(new TypeReference<List<Action>>() {})
                        .writeValueAsString(r.actions()));
        p.put("cooldown", r.cooldownSeconds());
        return p;
    }

    private Rule map(ResultSet rs, int n) throws SQLException {
        Timestamp fired = rs.getTimestamp("last_fired_at");
        return new Rule(
                rs.getLong("id"),
                rs.getString("name"),
                rs.getBoolean("enabled"),
                mapper.readValue(rs.getString("trigger"), Trigger.class),
                mapper.readValue(
                        rs.getString("conditions"), new TypeReference<List<Condition>>() {}),
                mapper.readValue(rs.getString("actions"), new TypeReference<List<Action>>() {}),
                rs.getInt("cooldown_seconds"),
                fired == null ? null : fired.toInstant());
    }
}
