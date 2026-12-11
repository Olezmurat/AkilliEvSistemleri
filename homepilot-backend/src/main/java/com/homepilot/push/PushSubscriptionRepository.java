package com.homepilot.push;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PushSubscriptionRepository {

    private static final String COLUMNS = "id, user_id, endpoint, p256dh, auth, level";

    private final JdbcClient jdbc;

    public PushSubscriptionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private static PushSubscription map(ResultSet rs, int n) throws SQLException {
        return new PushSubscription(
                rs.getLong("id"),
                rs.getLong("user_id"),
                rs.getString("endpoint"),
                rs.getString("p256dh"),
                rs.getString("auth"),
                PushLevel.valueOf(rs.getString("level")));
    }

    /**
     * Endpoint'e göre ekler ya da günceller. Aynı tarayıcıda başka hesapla giriş yapılırsa abonelik
     * yeni kullanıcıya geçer.
     */
    static final int MAX_PER_USER = 10;

    public void upsert(long userId, String endpoint, String p256dh, String auth, PushLevel level) {
        jdbc.sql(
                        """
                        insert into push_subscriptions (user_id, endpoint, p256dh, auth, level)
                        values (:userId, :endpoint, :p256dh, :auth, :level)
                        on conflict (endpoint) do update set user_id = excluded.user_id,
                            p256dh = excluded.p256dh, auth = excluded.auth, level = excluded.level
                        """)
                .param("userId", userId)
                .param("endpoint", endpoint)
                .param("p256dh", p256dh)
                .param("auth", auth)
                .param("level", level.name())
                .update();
        jdbc.sql(
                        """
                        delete from push_subscriptions where user_id = :userId and id not in (
                            select id from push_subscriptions where user_id = :userId
                            order by created_at desc, id desc limit :max)
                        """)
                .param("userId", userId)
                .param("max", MAX_PER_USER)
                .update();
    }

    public List<PushSubscription> findAll() {
        return jdbc.sql("select " + COLUMNS + " from push_subscriptions order by id")
                .query(PushSubscriptionRepository::map)
                .list();
    }

    public List<PushSubscription> findByUser(long userId) {
        return jdbc.sql(
                        "select "
                                + COLUMNS
                                + " from push_subscriptions where user_id = :userId order by id")
                .param("userId", userId)
                .query(PushSubscriptionRepository::map)
                .list();
    }

    public boolean deleteForUser(long userId, String endpoint) {
        return jdbc.sql(
                                "delete from push_subscriptions where user_id = :userId"
                                        + " and endpoint = :endpoint")
                        .param("userId", userId)
                        .param("endpoint", endpoint)
                        .update()
                > 0;
    }

    public void deleteByEndpoint(String endpoint) {
        jdbc.sql("delete from push_subscriptions where endpoint = :endpoint")
                .param("endpoint", endpoint)
                .update();
    }

    public int deleteAllForUser(long userId) {
        return jdbc.sql("delete from push_subscriptions where user_id = :userId")
                .param("userId", userId)
                .update();
    }
}
