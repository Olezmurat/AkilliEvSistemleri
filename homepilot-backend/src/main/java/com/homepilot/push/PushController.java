package com.homepilot.push;

import com.homepilot.common.ApiException.ConflictException;
import com.homepilot.user.User;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Giriş yapmış herkes kendi cihazlarının push aboneliklerini yönetir. */
@RestController
@RequestMapping("/api/v1/push")
public class PushController {

    static final String DISABLED_MSG = "Bildirimler sunucuda ayarlanmamış";

    private final PushProperties props;
    private final PushSubscriptionRepository repo;

    public PushController(PushProperties props, PushSubscriptionRepository repo) {
        this.props = props;
        this.repo = repo;
    }

    @GetMapping("/config")
    public PushRequests.Config config() {
        return props.enabled()
                ? new PushRequests.Config(true, props.publicKey())
                : new PushRequests.Config(false, null);
    }

    @GetMapping("/subscriptions")
    public List<PushRequests.SubscriptionInfo> list(@AuthenticationPrincipal User user) {
        return repo.findByUser(user.id()).stream()
                .map(s -> new PushRequests.SubscriptionInfo(s.endpoint(), s.level()))
                .toList();
    }

    @PutMapping("/subscriptions")
    public PushRequests.SubscriptionInfo subscribe(
            @AuthenticationPrincipal User user, @Valid @RequestBody PushRequests.Subscribe req) {
        if (!props.enabled()) {
            throw new ConflictException(DISABLED_MSG);
        }
        repo.upsert(user.id(), req.endpoint(), req.keys().p256dh(), req.keys().auth(), req.level());
        return new PushRequests.SubscriptionInfo(req.endpoint(), req.level());
    }

    @DeleteMapping("/subscriptions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsubscribe(
            @AuthenticationPrincipal User user,
            @RequestBody(required = false) PushRequests.Unsubscribe req) {
        if (req != null && req.endpoint() != null) {
            repo.deleteForUser(user.id(), req.endpoint());
        }
    }
}
