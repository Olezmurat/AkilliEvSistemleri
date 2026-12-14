package com.homepilot.user;

import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Giriş yapmış ev sahibinin kendi kurtarma kodları. */
@RestController
@RequestMapping("/api/v1/me/recovery-codes")
@PreAuthorize("hasRole('OWNER')")
public class RecoveryCodeController {

    public record Status(int remaining) {}

    public record Generated(List<String> codes) {}

    private final RecoveryCodeService service;

    public RecoveryCodeController(RecoveryCodeService service) {
        this.service = service;
    }

    @GetMapping
    public Status status(@AuthenticationPrincipal User user) {
        return new Status(service.remaining(user.id()));
    }

    @PostMapping
    public Generated regenerate(@AuthenticationPrincipal User user) {
        return new Generated(service.regenerate(user.id()));
    }
}
