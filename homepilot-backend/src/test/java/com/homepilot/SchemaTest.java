package com.homepilot;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

class SchemaTest extends IntegrationTest {

    @Autowired JdbcClient jdbc;

    @Test
    void seedHomeHasFiveRoomsAndTwelveDevices() {
        assertThat(jdbc.sql("select count(*) from rooms").query(Long.class).single()).isEqualTo(5);
        assertThat(jdbc.sql("select count(*) from devices").query(Long.class).single())
                .isEqualTo(12);
        assertThat(
                        jdbc.sql("select name from rooms order by sort_order")
                                .query(String.class)
                                .list())
                .containsExactly("Salon", "Mutfak", "Yatak Odası", "Banyo", "Koridor");
    }
}
