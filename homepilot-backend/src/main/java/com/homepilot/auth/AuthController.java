package com.homepilot.auth;

import com.homepilot.common.ApiException.TooManyRequestsException;
import com.homepilot.common.ApiException.UnauthorizedException;
import com.homepilot.user.RecoveryCodeService;
import com.homepilot.user.Role;
import com.homepilot.user.User;
import com.homepilot.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    public record LoginRequest(
            @NotBlank @Size(max = 50) String username,
            @NotBlank @Size(max = 200) String password) {}

    /**
     * @param roomId yalnızca çocuk hesabında: kullanabileceği oda
     */
    public record MeResponse(
            long id, String username, String displayName, String role, Long roomId) {}

    private MeResponse meOf(User u) {
        Long roomId = u.role() == Role.CHILD ? users.findRoomId(u.id()).orElse(null) : null;
        return new MeResponse(u.id(), u.username(), u.displayName(), u.role().name(), roomId);
    }

    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository contextRepository;
    private final CsrfTokenRepository csrfRepository;
    private final LoginAttemptLimiter limiter;
    private final UserRepository users;
    private final RecoveryCodeService recovery;

    public AuthController(
            AuthenticationManager authenticationManager,
            SecurityContextRepository contextRepository,
            CsrfTokenRepository csrfRepository,
            LoginAttemptLimiter limiter,
            UserRepository users,
            RecoveryCodeService recovery) {
        this.authenticationManager = authenticationManager;
        this.contextRepository = contextRepository;
        this.csrfRepository = csrfRepository;
        this.limiter = limiter;
        this.users = users;
        this.recovery = recovery;
    }

    @PostMapping("/login")
    public MeResponse login(
            @Valid @RequestBody LoginRequest req,
            HttpServletRequest request,
            HttpServletResponse response) {
        if (limiter.isBlocked(req.username())) {
            throw new TooManyRequestsException(
                    "Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.");
        }
        Authentication auth;
        try {
            auth =
                    authenticationManager.authenticate(
                            UsernamePasswordAuthenticationToken.unauthenticated(
                                    req.username(), req.password()));
        } catch (AuthenticationException e) {
            limiter.recordFailure(req.username());
            throw new UnauthorizedException("Kullanıcı adı veya şifre hatalı");
        }
        limiter.reset(req.username());

        // Oturum sabitleme (session fixation) ve CSRF token sabitlemesine karşı: oturum kimliğini
        // ve token'ı yenile.
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        contextRepository.saveContext(context, request, response);
        CsrfToken fresh = csrfRepository.generateToken(request);
        csrfRepository.saveToken(fresh, request, response);

        return meOf((User) auth.getPrincipal());
    }

    public record ForgotRequest(@NotBlank @Size(max = 50) String username) {}

    /**
     * "Şifremi unuttum": e-posta yok; istek ev sahibinin Ayarlar sayfasına düşer, ev sahibi yeni
     * şifre verir. Kullanıcı var olsa da olmasa da yanıt aynıdır.
     */
    @PostMapping("/forgot")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void forgot(@Valid @RequestBody ForgotRequest req) {
        users.requestPasswordReset(req.username().strip());
    }

    public record RecoverRequest(
            @NotBlank @Size(max = 50) String username,
            @NotBlank @Size(max = 40) String code,
            @NotBlank @Size(max = 200) String newPassword) {}

    /**
     * Ev sahibi kurtarma kodu ile şifre sıfırlama (evde başka ev sahibi yoksa). Hatalı denemeler
     * girişle aynı sınıra tabidir; kullanıcı yok, ev sahibi değil ya da kod yanlış ise aynı yanıt.
     */
    @PostMapping("/recover")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void recover(@Valid @RequestBody RecoverRequest req) {
        String username = req.username().strip();
        String key = "kurtarma:" + username;
        if (limiter.isBlocked(key)) {
            throw new TooManyRequestsException(
                    "Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.");
        }
        if (!recovery.recover(username, req.code(), req.newPassword())) {
            limiter.recordFailure(key);
            throw new UnauthorizedException("Kullanıcı adı veya kurtarma kodu hatalı");
        }
        limiter.reset(key);
        limiter.reset(username);
    }

    @GetMapping("/me")
    public MeResponse me(@AuthenticationPrincipal User user) {
        return meOf(user);
    }

    /** SPA'nın XSRF-TOKEN çerezini almasını sağlar. */
    @GetMapping("/csrf")
    public ResponseEntity<Void> csrf(CsrfToken token) {
        token.getToken(); // ertelenmiş token'ı yükleyip çereze yazdırır
        return ResponseEntity.noContent().build();
    }
}
