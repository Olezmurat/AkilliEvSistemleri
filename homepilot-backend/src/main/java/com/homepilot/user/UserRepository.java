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
            "select id, username, display_name, role, enabled, created_at, room_id,"
                    + " password_reset_requested_at from users";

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
                rs.getTimestamp("created_at").toInstant(),
                rs.getObject("room_id", Long.class),
                instantOrNull(rs.getTimestamp("password_reset_requested_at")));
    }

    private static java.time.Instant instantOrNull(java.sql.Timestamp t) {
        return t == null ? null : t.toInstant();
    }

    /**
     * "Şifremi unuttum": etkin hesapta isteği işaretler. Bilinmeyen kullanıcı sessizce yok sayılır
     * (yanıt aynı kalır, kullanıcı adları denenerek bulunamaz).
     */
    public void requestPasswordReset(String username) {
        jdbc.sql(
                        """
                        update users set password_reset_requested_at = now()
                        where username = :username and enabled\
                        """)
                .param("username", username)
                .update();
    }

    /** Ev sahibi isteği yeni şifre vermeden kapatır. */
    public boolean dismissPasswordReset(long id) {
        return jdbc.sql("update users set password_reset_requested_at = null where id = :id")
                        .param("id", id)
                        .update()
                > 0;
    }

    /**
     * Çocuk hesabının şu anki odası (her kontrolde veritabanından: oda değişince hemen geçerli).
     */
    public Optional<Long> findRoomId(long userId) {
        return jdbc.sql("select room_id from users where id = :id and room_id is not null")
                .param("id", userId)
                .query(Long.class)
                .optional();
    }

    public Optional<Long> findRoomIdByName(String name) {
        return jdbc.sql("select id from rooms where name = :name")
                .param("name", name)
                .query(Long.class)
                .optional();
    }

    public boolean roomExists(long roomId) {
        return jdbc.sql("select count(*) from rooms where id = :id")
                        .param("id", roomId)
                        .query(Long.class)
                        .single()
                > 0;
    }

    public long count() {
        return jdbc.sql("select count(*) from users").query(Long.class).single();
    }

    public long insert(String username, String passwordHash, String displayName, Role role) {
        return insert(username, passwordHash, displayName, role, null);
    }

    public long insert(
            String username, String passwordHash, String displayName, Role role, Long roomId) {
        var keys = new GeneratedKeyHolder();
        jdbc.sql(
                        """
                        insert into users (username, password_hash, display_name, role, room_id)
                        values (:username, :hash, :displayName, :role, :roomId)\
                        """)
                .param("roomId", roomId)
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
        return update(id, displayName, role, enabled, passwordHash, null);
    }

    public boolean update(
            long id,
            String displayName,
            Role role,
            boolean enabled,
            String passwordHash,
            Long roomId) {
        return jdbc.sql(
                                """
                                update users set display_name = :displayName, role = :role,
                                    enabled = :enabled, room_id = :roomId,
                                    password_hash = coalesce(:hash, password_hash),
                                    password_reset_requested_at = case
                                        when cast(:hash as varchar) is null
                                        then password_reset_requested_at end
                                where id = :id\
                                """)
                        .param("id", id)
                        .param("displayName", displayName)
                        .param("role", role.name())
                        .param("enabled", enabled)
                        .param("hash", passwordHash)
                        .param("roomId", roomId)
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
