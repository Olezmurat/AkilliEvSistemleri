package com.homepilot.demo;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Sunum modu (yalnızca {@code sunum} profilinde, yalnızca ev sahibine açık). */
@RestController
@RequestMapping("/api/v1/demo")
@PreAuthorize("hasRole('OWNER')")
@ConditionalOnProperty(name = "homepilot.demo.enabled", havingValue = "true")
public class DemoController {

    private final DemoService demo;

    public DemoController(DemoService demo) {
        this.demo = demo;
    }

    @GetMapping
    public DemoState state() {
        return demo.state();
    }

    @PostMapping("/start")
    public DemoState start() throws Exception {
        return demo.start();
    }

    @PostMapping("/next")
    public DemoState next() throws Exception {
        return demo.next();
    }

    @PostMapping("/stop")
    public DemoState stop() throws Exception {
        return demo.stop();
    }
}
