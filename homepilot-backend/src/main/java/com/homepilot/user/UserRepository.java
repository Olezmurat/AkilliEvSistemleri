package com.homepilot.user;

import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class UserRepository {

    private final JdbcClient jdbc;

    public UserRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<User> findByUsername(String username) {
        return jdbc.sql(
                        """
                        select id, username, password_hash, display_name, role, enabled
                        from users where lower(username) = lower(:username)\
                        """)
                .param("username", username)
                .query((rs, n) ->
                        new User(
                                rs.getLong("id"),
                                rs.getString("username"),
                                rs.getString("password_hash"),
                                rs.getString("display_name"),
                                Role.valueOf(rs.getString("role")),
                                rs.getBoolean("enabled")))
                .optional();
    }

    public long count() {
        return jdbc.sql("select count(*) from users").query(Long.class).single();
    }

    public long insert(String username, String passwordHash, String displayName, Role role) {
        var keys = new GeneratedKeyHolder();
        jdbc.sql(
                        """
                        insert into users (username, password_hash, display_name, role)
                        values (:username, :hash, :displayName, :role)\
                        """)
                .param("username", username)
                .param("hash", passwordHash)
                .param("displayName", displayName)
                .param("role", role.name())
                .update(keys, "id");
        return keys.getKey().longValue();
    }
}
