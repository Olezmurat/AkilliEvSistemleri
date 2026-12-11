package com.homepilot.automation;

import com.homepilot.common.ApiException.NotFoundException;
import com.homepilot.event.AutomationChangedEvent;
import com.homepilot.event.EventBus;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/automations")
public class AutomationController {

    public record EnabledRequest(boolean enabled) {}

    private static final String NOT_FOUND = "Otomasyon bulunamadı";

    private final RuleRepository rules;
    private final RuleValidator validator;
    private final EventBus bus;

    public AutomationController(RuleRepository rules, RuleValidator validator, EventBus bus) {
        this.rules = rules;
        this.validator = validator;
        this.bus = bus;
    }

    @GetMapping
    public List<RuleDto> list() {
        return rules.findAll().stream().map(RuleDto::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('OWNER')")
    public RuleDto create(@RequestBody RuleRequest request) {
        validator.validate(request);
        long id = rules.insert(request);
        return changed(id);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('OWNER')")
    public RuleDto update(@PathVariable long id, @RequestBody RuleRequest request) {
        rules.findById(id).orElseThrow(() -> new NotFoundException(NOT_FOUND));
        validator.validate(request);
        rules.update(id, request);
        return changed(id);
    }

    @PatchMapping("/{id}/enabled")
    @PreAuthorize("hasRole('OWNER')")
    public RuleDto setEnabled(@PathVariable long id, @RequestBody EnabledRequest request) {
        if (!rules.setEnabled(id, request.enabled())) {
            throw new NotFoundException(NOT_FOUND);
        }
        return changed(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('OWNER')")
    public void delete(@PathVariable long id) {
        if (!rules.delete(id)) {
            throw new NotFoundException(NOT_FOUND);
        }
        bus.publish(new AutomationChangedEvent());
    }

    private RuleDto changed(long id) {
        bus.publish(new AutomationChangedEvent());
        return RuleDto.from(rules.findById(id).orElseThrow(() -> new NotFoundException(NOT_FOUND)));
    }
}
