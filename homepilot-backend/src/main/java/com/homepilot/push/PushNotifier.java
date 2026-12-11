package com.homepilot.push;

import com.homepilot.event.AutomationFiredEvent;
import com.homepilot.event.EventBus;
import com.homepilot.user.UserAccessRevoked;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * NOTIFY bildirimlerini abonelere push olarak gönderir. Motor iş parçacığında yalnızca gerçek zaman
 * sınırı denetlenir; gönderim ayrı yürütücüde yapılır, yavaş bir push servisi simülasyonu
 * bekletmez.
 */
@Component
public class PushNotifier implements AutoCloseable {

    /**
     * Aynı kural en fazla bu sıklıkta push gönderir (gerçek zaman, simülasyon hızından bağımsız).
     */
    static final Duration MIN_INTERVAL = Duration.ofSeconds(60);

    /** Bekleyen gönderim sınırı; dolarsa yeni bildirim kuyruğa alınmaz, uyarı loglanır. */
    static final int QUEUE_LIMIT = 100;

    private static final Logger log = LoggerFactory.getLogger(PushNotifier.class);

    private final PushSubscriptionRepository repo;
    private final Optional<PushSender> sender;
    private final Clock clock;
    private final Executor executor;
    private final Runnable unsubscribe;

    private final Map<Long, Instant> lastPushByRule = new HashMap<>();
    private final Map<Long, Instant> lastFiringByRule = new HashMap<>();

    /**
     * Gönderim yürütücüsü bean değildir: {@code Executor} türünde bir bean, Spring Boot'un
     * varsayılan {@code applicationTaskExecutor}'ını sessizce devre dışı bırakır.
     */
    @Autowired
    public PushNotifier(
            EventBus bus, PushSubscriptionRepository repo, Optional<PushSender> sender) {
        this(bus, repo, sender, Clock.systemUTC(), newSenderExecutor());
    }

    static ExecutorService newSenderExecutor() {
        return new ThreadPoolExecutor(
                1,
                1,
                0,
                TimeUnit.MILLISECONDS,
                new ArrayBlockingQueue<>(QUEUE_LIMIT),
                Thread.ofVirtual().name("push-sender").factory());
    }

    synchronized int trackedRules() {
        return lastPushByRule.size();
    }

    PushNotifier(
            EventBus bus,
            PushSubscriptionRepository repo,
            Optional<PushSender> sender,
            Clock clock,
            Executor executor) {
        this.repo = repo;
        this.sender = sender;
        this.clock = clock;
        this.executor = executor;
        this.unsubscribe = bus.subscribe(this::onEvent);
    }

    private void onEvent(Object event) {
        if (event instanceof AutomationFiredEvent e
                && e.message() != null
                && e.level() != null
                && sender.isPresent()
                && allowed(e)) {
            PushMessage msg =
                    new PushMessage(
                            e.ruleName(), e.message(), e.level(), e.ruleId(), e.actionIndex());
            try {
                executor.execute(() -> deliver(msg));
            } catch (RejectedExecutionException ex) {
                log.warn("Push kuyruğa alınamadı: {}", ex.toString());
            }
        }
    }

    /** Aynı tetiklenmenin (aynı simüle {@code firedAt}) NOTIFY'ları sınıra tek gönderim sayılır. */
    private synchronized boolean allowed(AutomationFiredEvent e) {
        if (e.firedAt().equals(lastFiringByRule.get(e.ruleId()))) {
            return true;
        }
        Instant now = clock.instant();
        forgetExpired(now);
        Instant last = lastPushByRule.get(e.ruleId());
        if (last != null && Duration.between(last, now).compareTo(MIN_INTERVAL) < 0) {
            return false;
        }
        lastPushByRule.put(e.ruleId(), now);
        lastFiringByRule.put(e.ruleId(), e.firedAt());
        return true;
    }

    /** Süresi dolan kurallar sınıra etki etmez; silinen kurallar bellekte birikmesin. */
    private void forgetExpired(Instant now) {
        lastPushByRule
                .entrySet()
                .removeIf(en -> {
                    boolean expired =
                            Duration.between(en.getValue(), now).compareTo(MIN_INTERVAL) >= 0;
                    if (expired) {
                        lastFiringByRule.remove(en.getKey());
                    }
                    return expired;
                });
    }

    private void deliver(PushMessage msg) {
        PushSender s = sender.orElseThrow();
        for (PushSubscription sub : repo.findAll()) {
            if (!sub.level().accepts(msg.level())) {
                continue;
            }
            PushSender.Result r;
            try {
                r = s.send(sub, msg);
            } catch (RuntimeException ex) {
                log.warn("Push gönderimi hata verdi: {}", ex.toString());
                r = PushSender.Result.FAILED;
            }
            if (r == PushSender.Result.GONE) {
                repo.deleteByEndpoint(sub.endpoint());
            }
        }
    }

    /** Kapatılan veya silinen kullanıcının bütün cihazlarında bildirimler biter. */
    @TransactionalEventListener(fallbackExecution = true)
    public void onAccessRevoked(UserAccessRevoked e) {
        repo.deleteAllForUser(e.userId());
    }

    @Override
    public void close() {
        unsubscribe.run();
        if (executor instanceof ExecutorService es) {
            es.shutdownNow();
        }
    }
}
