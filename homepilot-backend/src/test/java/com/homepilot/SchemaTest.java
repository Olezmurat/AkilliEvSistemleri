package com.homepilot;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

class SchemaTest extends IntegrationTest {

    @Autowired JdbcClient jdbc;

    @Test
    void seedHomeHasSevenRoomsAndTwentyNineDevices() {
        assertThat(jdbc.sql("select count(*) from rooms").query(Long.class).single()).isEqualTo(7);
        assertThat(jdbc.sql("select count(*) from devices").query(Long.class).single())
                .isEqualTo(29);
        // V10: yatak odasındaki masaüstü bilgisayarın prizi
        assertThat(
                        jdbc.sql(
                                        "select r.name from devices d join rooms r on r.id = d.room_id"
                                                + " where d.name = 'Bilgisayar Prizi' and d.type = 'PLUG'")
                                .query(String.class)
                                .single())
                .isEqualTo("Yatak Odası");
        assertThat(
                        jdbc.sql("select name from rooms order by sort_order")
                                .query(String.class)
                                .list())
                .containsExactly(
                        "Salon",
                        "Mutfak",
                        "Yatak Odası",
                        "Banyo",
                        "Koridor",
                        "Çocuk Odası",
                        "Bahçe");
    }
}
