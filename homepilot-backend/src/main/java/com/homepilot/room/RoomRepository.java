package com.homepilot.room;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class RoomRepository {

    public record Room(long id, String name, int sortOrder) {}

    private final JdbcClient jdbc;

    public RoomRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<Room> findAllOrdered() {
        return jdbc.sql("select id, name, sort_order from rooms order by sort_order, id")
                .query((rs, n) ->
                        new Room(rs.getLong("id"), rs.getString("name"), rs.getInt("sort_order")))
                .list();
    }
}
