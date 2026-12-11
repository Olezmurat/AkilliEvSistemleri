package com.homepilot.user;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class UserRepository {

    private static final String COLUMNS =
            "id, username, password_hash, display_name, role, enabled";

    private final JdbcClient jdbc;

    public UserRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private static User map(ResultSet rs, int n) throws SQLException {
        return new User(
                rs.getLong("id"),
                rs.getString("username"),
                rs.getString("password_hash"),
                rs.getString("display_name"),
                Role.valueOf(rs.getString("role")),
                rs.getBoolean("enabled"));
    }

    public Optional<User> findByUsername(String username) {
        return jdbc.sql(
                        "select "
                                + COLUMNS
                                + " from users where lower(username) = lower(:username)")
                .param("username", username)
                .query(UserRepository::map)
                .optional();
    }

    public Optional<User> findById(long id) {
        return jdbc.sql("select " + COLUMNS + " from users where id = :id")
                .param("id", id)
                .query(UserRepository::map)
                .optional();
    }

    private static final String DTO_COLUMNS =
            "select id, username, display_name, role, enabled, created_at from users";

    public List<UserDto> findAll() {
        return jdbc.sql(DTO_COLUMNS + " order by id").query(UserRepository::mapDto).list();
    }

    public Optional<UserDto> findDtoById(long id) {
        return jdbc.sql(DTO_COLUMNS + " where id = :id")
                .param("id", id)
                .query(UserRepository::mapDto)
                .optional();
    }

    private static UserDto mapDto(java.sql.ResultSet rs, int n) throws java.sql.SQLException {
        return new UserDto(
                rs.getLong("id"),
                rs.getString("username"),
                rs.getString("display_name"),
                Role.valueOf(rs.getString("role")),
                rs.getBoolean("enabled"),
                rs.getTimestamp("created_at").toInstant());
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

    /**
     * @param passwordHash null ise şifre değişmez
     */
    public boolean update(
            long id, String displayName, Role role, boolean enabled, String passwordHash) {
        return jdbc.sql(
                                """
                                update users set display_name = :displayName, role = :role,
                                    enabled = :enabled,
                                    password_hash = coalesce(:hash, password_hash)
                                where id = :id\
                                """)
                        .param("id", id)
                        .param("displayName", displayName)
                        .param("role", role.name())
                        .param("enabled", enabled)
                        .param("hash", passwordHash)
                        .update()
                > 0;
    }

    public boolean delete(long id) {
        return jdbc.sql("delete from users where id = :id").param("id", id).update() > 0;
    }

    /**
     * Etkin OWNER satırlarını transaction sonuna kadar kilitler; "son ev sahibi" kontrolü yarışsız
     * olur.
     */
    public List<Long> lockEnabledOwners() {
        return jdbc.sql(
                        "select id from users where role = 'OWNER' and enabled order by id for update")
                .query(Long.class)
                .list();
    }
}
