package com.homepilot;

import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

/** Gerçek PostgreSQL (homepilot_test) üzerinde çalışan testlerin ortak tabanı. Bağlam açılırken şema temizlenip yeniden kurulur. */
@SpringBootTest
@ActiveProfiles("test")
@Import(IntegrationTest.CleanMigrate.class)
public abstract class IntegrationTest {

    @TestConfiguration
    static class CleanMigrate {
        @Bean
        FlywayMigrationStrategy cleanThenMigrate() {
            return flyway -> {
                flyway.clean();
                flyway.migrate();
            };
        }
    }
}
