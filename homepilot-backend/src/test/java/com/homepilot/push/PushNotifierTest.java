package com.homepilot.push;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.IntegrationTest;
import com.homepilot.automation.model.Action;
import com.homepilot.event.AutomationFiredEvent;
import com.homepilot.event.EventBus;
import com.homepilot.user.Role;
import com.homepilot.user.UserAccessRevoked;
import com.homepilot.user.UserRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;

class PushNotifierTest extends IntegrationTest {

    static final Instant SIM = Instant.parse("2026-03-01T09:00:00Z");

    @Autowired PushSubscriptionRepository repo;
    @Autowired UserRepository users;
    @Autowired JdbcClient jdbc;
    @Autowired ApplicationEventPublisher events;

    final EventBus bus = new EventBus();
    final MutableClock clock = new MutableClock(Instant.parse("2026-12-11T10:00:00Z"));
    final FakeSender sender = new FakeSender();
    PushNotifier notifier;
    long admin;

    @BeforeEach
    void setUp() {
        jdbc.sql("delete from push_subscriptions").update();
        admin =
                jdbc.sql("select id from users where username = 'admin'")
                        .query(Long.class)
                        .single();
        notifier = new PushNotifier(bus, repo, Optional.of(sender), clock, Runnable::run);
    }

    @AfterEach
    void tearDown() {
        notifier.close();
        jdbc.sql("delete from push_subscriptions").update();
    }

    static AutomationFiredEvent fired(long ruleId, Instant at, Action.Level level, int index) {
        return new AutomationFiredEvent(
                ruleId, "Kural " + ruleId, at, "mesaj " + index, level, index);
    }

    List<String> endpoints() {
        return sender.calls.stream().map(c -> c.sub().endpoint()).toList();
    }

    @Test
    void filtersByLevel() {
        repo.upsert(admin, "https://p/all", "k", "a", PushLevel.ALL);
        repo.upsert(admin, "https://p/warn", "k", "a", PushLevel.WARNING);

        bus.publish(fired(1, SIM, Action.Level.INFO, 0));
        assertThat(endpoints()).containsExactly("https://p/all");

        sender.calls.clear();
        bus.publish(fired(2, SIM, Action.Level.WARNING, 0));
        assertThat(endpoints()).containsExactlyInAnyOrder("https://p/all", "https://p/warn");
        PushMessage m = sender.calls.getFirst().msg();
        assertThat(m.title()).isEqualTo("Kural 2");
        assertThat(m.body()).isEqualTo("mesaj 0");
        assertThat(m.level()).isEqualTo(Action.Level.WARNING);
        assertThat(m.ruleId()).isEqualTo(2);
        assertThat(m.actionIndex()).isZero();
    }

    @Test
    void ignoresFiringsWithoutMessage() {
        repo.upsert(admin, "https://p/all", "k", "a", PushLevel.ALL);
        bus.publish(new AutomationFiredEvent(1, "Kural", SIM, null, null, -1));
        assertThat(sender.calls).isEmpty();
    }

    @Test
    void forgetsRulesOnceTheirIntervalPassed() {
        bus.publish(fired(1, SIM, Action.Level.WARNING, 0));
        bus.publish(fired(2, SIM, Action.Level.WARNING, 0));
        assertThat(notifier.trackedRules()).isEqualTo(2);

        clock.advance(PushNotifier.MIN_INTERVAL.plusSeconds(1));
        bus.publish(fired(3, SIM.plusSeconds(60), Action.Level.WARNING, 0));
        assertThat(notifier.trackedRules()).isEqualTo(1);
    }

    @Test
    void senderQueueIsBounded() throws Exception {
        ExecutorService ex = PushNotifier.newSenderExecutor();
        java.util.concurrent.CountDownLatch hold = new java.util.concurrent.CountDownLatch(1);
        try {
            ex.execute(() -> {
                try {
                    hold.await();
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            });
            for (int i = 0; i < PushNotifier.QUEUE_LIMIT; i++) {
                ex.execute(() -> {});
            }
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> ex.execute(() -> {}))
                    .isInstanceOf(java.util.concurrent.RejectedExecutionException.class);
        } finally {
            hold.countDown();
            ex.shutdownNow();
        }
    }

    @Test
    void throttlesPerRuleInRealTime() {
        repo.upsert(admin, "https://p/all", "k", "a", PushLevel.ALL);

        bus.publish(fired(7, SIM, Action.Level.WARNING, 0));
        assertThat(sender.calls).hasSize(1);

        clock.advance(Duration.ofSeconds(30));
        bus.publish(fired(7, SIM.plusSeconds(1800), Action.Level.WARNING, 0));
        assertThat(sender.calls).hasSize(1);

        bus.publish(fired(8, SIM.plusSeconds(1800), Action.Level.WARNING, 0));
        assertThat(sender.calls).hasSize(2);

        clock.advance(Duration.ofSeconds(31));
        bus.publish(fired(7, SIM.plusSeconds(3600), Action.Level.WARNING, 0));
        assertThat(sender.calls).hasSize(3);
        assertThat(sender.calls.getLast().msg().ruleId()).isEqualTo(7);
    }

    @Test
    void notifiesOfOneFiringGoTogether() {
        repo.upsert(admin, "https://p/all", "k", "a", PushLevel.ALL);
        bus.publish(fired(7, SIM, Action.Level.INFO, 0));
        clock.advance(Duration.ofMillis(5));
        bus.publish(fired(7, SIM, Action.Level.WARNING, 1));
        assertThat(sender.calls).extracting(c -> c.msg().actionIndex()).containsExactly(0, 1);
    }

    @Test
    void goneSubscriptionIsDeleted() {
        repo.upsert(admin, "https://p/gone", "k", "a", PushLevel.ALL);
        repo.upsert(admin, "https://p/failed", "k", "a", PushLevel.ALL);
        sender.results.put("https://p/gone", PushSender.Result.GONE);
        sender.results.put("https://p/failed", PushSender.Result.FAILED);

        bus.publish(fired(1, SIM, Action.Level.WARNING, 0));

        assertThat(repo.findAll())
                .extracting(PushSubscription::endpoint)
                .containsExactly("https://p/failed");
    }

    @Test
    void failureForOneSubscriptionDoesNotStopOthers() {
        repo.upsert(admin, "https://p/boom", "k", "a", PushLevel.ALL);
        repo.upsert(admin, "https://p/ok", "k", "a", PushLevel.ALL);
        sender.throwFor = "https://p/boom";

        bus.publish(fired(1, SIM, Action.Level.WARNING, 0));

        assertThat(endpoints()).contains("https://p/ok");
        assertThat(repo.findAll()).hasSize(2);
    }

    @Test
    void revokedUserSubscriptionsAreDeleted() {
        long member =
                users.findByUsername("bildirim-uye")
                        .map(u -> u.id())
                        .orElseGet(() ->
                                users.insert("bildirim-uye", "x", "Bildirim Üye", Role.MEMBER));
        repo.upsert(member, "https://p/member1", "k", "a", PushLevel.ALL);
        repo.upsert(member, "https://p/member2", "k", "a", PushLevel.ALL);
        repo.upsert(admin, "https://p/admin", "k", "a", PushLevel.ALL);

        events.publishEvent(new UserAccessRevoked(member));

        assertThat(repo.findAll())
                .extracting(PushSubscription::endpoint)
                .containsExactly("https://p/admin");
    }

    @Test
    void slowSenderDoesNotBlockEngine() throws Exception {
        repo.upsert(admin, "https://p/all", "k", "a", PushLevel.ALL);
        ExecutorService exec = Executors.newSingleThreadExecutor();
        FakeSender slow = new FakeSender();
        slow.sleepMs = 2000;
        PushNotifier async = new PushNotifier(bus, repo, Optional.of(slow), clock, exec);
        notifier.close();
        try {
            long start = System.nanoTime();
            bus.publish(fired(1, SIM, Action.Level.WARNING, 0));
            long elapsedMs = (System.nanoTime() - start) / 1_000_000;
            assertThat(elapsedMs).isLessThan(200);
        } finally {
            async.close();
            exec.shutdownNow();
        }
    }

    record Call(PushSubscription sub, PushMessage msg) {}

    static class FakeSender implements PushSender {
        final List<Call> calls = new CopyOnWriteArrayList<>();
        final Map<String, Result> results = new ConcurrentHashMap<>();
        volatile String throwFor;
        volatile long sleepMs;

        @Override
        public Result send(PushSubscription sub, PushMessage msg) {
            if (sleepMs > 0) {
                try {
                    Thread.sleep(sleepMs);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            }
            if (sub.endpoint().equals(throwFor)) {
                throw new IllegalStateException("bozuk");
            }
            calls.add(new Call(sub, msg));
            return results.getOrDefault(sub.endpoint(), Result.SENT);
        }
    }

    static class MutableClock extends Clock {
        private volatile Instant now;

        MutableClock(Instant now) {
            this.now = now;
        }

        void advance(Duration d) {
            now = now.plus(d);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}
