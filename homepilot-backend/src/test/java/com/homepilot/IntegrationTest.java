package com.homepilot;

import com.homepilot.auth.LoginAttemptLimiter;
import com.homepilot.simulation.HomeState;
import com.homepilot.user.AdminBootstrap;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

/**
 * Gerçek PostgreSQL (homepilot_test) üzerinde çalışan testlerin ortak tabanı. Spring bağlamları
 * sınıflar arasında paylaşıldığı için her test sınıfı ilk testinden önce veritabanını sıfırlar ve
 * bellekteki durumu yeniden yükler; böylece sonuç çalışma sırasından bağımsızdır.
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(IntegrationTest.CleanMigrate.class)
public abstract class IntegrationTest {

    private static final Set<Class<?>> initialized = ConcurrentHashMap.newKeySet();

    @Autowired Flyway flyway;
    @Autowired HomeState homeState;
    @Autowired AdminBootstrap adminBootstrap;
    @Autowired LoginAttemptLimiter limiter;
    @Autowired com.homepilot.simulation.SimulationTicker ticker;
    @Autowired com.homepilot.automation.AutomationEngine automationEngine;

    @BeforeEach
    void resetDatabaseOncePerClass() throws Exception {
        if (initialized.add(getClass())) {
            flyway.clean();
            flyway.migrate();
            homeState.load();
            ticker.reset();
            automationEngine.reload();
            adminBootstrap.run(null);
            limiter.reset(ApiTest.ADMIN);
        }
    }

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
