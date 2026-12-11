package com.homepilot.common;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

/** Tüm hataları RFC 9457 ProblemDetail yanıtlarına çevirir; iç ayrıntı istemciye sızdırılmaz. */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ApiException.class)
    ResponseEntity<ProblemDetail> handleApi(ApiException e) {
        return problem(e.status(), e.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ProblemDetail> handleValidation(MethodArgumentNotValidException e) {
        // Kendi Türkçe mesajı olan kısıtlar olduğu gibi, varsayılan mesajlılar alan adıyla
        // gösterilir.
        boolean anyDefault = false;
        java.util.LinkedHashSet<String> parts = new java.util.LinkedHashSet<>();
        for (var f : e.getBindingResult().getFieldErrors()) {
            if (customMessage(f)) {
                parts.add(f.getDefaultMessage());
            } else {
                anyDefault = true;
                parts.add(f.getField() + ": " + f.getDefaultMessage());
            }
        }
        String detail = String.join("; ", parts);
        return problem(HttpStatus.BAD_REQUEST, anyDefault ? "Geçersiz istek: " + detail : detail);
    }

    private static boolean customMessage(org.springframework.validation.FieldError f) {
        return f.contains(jakarta.validation.ConstraintViolation.class)
                && !f.unwrap(jakarta.validation.ConstraintViolation.class)
                        .getMessageTemplate()
                        .startsWith("{");
    }

    @ExceptionHandler({
        HttpMessageNotReadableException.class,
        MethodArgumentTypeMismatchException.class
    })
    ResponseEntity<ProblemDetail> handleUnreadable(Exception e) {
        return problem(HttpStatus.BAD_REQUEST, "İstek okunamadı");
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ProblemDetail> handleUnexpected(Exception e) throws Exception {
        if (e instanceof org.springframework.web.ErrorResponse
                || e instanceof org.springframework.security.access.AccessDeniedException) {
            throw e; // Spring MVC / Security kendi durum kodunu üretsin
        }
        log.error("Beklenmeyen hata", e);
        return problem(HttpStatus.INTERNAL_SERVER_ERROR, "Beklenmeyen bir hata oluştu");
    }

    public static ResponseEntity<ProblemDetail> problem(HttpStatus status, String detail) {
        return ResponseEntity.status(status).body(ProblemDetail.forStatusAndDetail(status, detail));
    }
}
