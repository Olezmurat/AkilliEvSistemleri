package com.homepilot.scene;

import com.homepilot.automation.RuleRepository;
import com.homepilot.automation.RuleValidator;
import com.homepilot.common.ApiException;
import com.homepilot.common.ApiException.NotFoundException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/scenes")
public class SceneController {

    private static final String NOT_FOUND = "Sahne bulunamadı";

    private final SceneRepository scenes;
    private final SceneRunner runner;
    private final RuleValidator validator;
    private final RuleRepository rules;

    public SceneController(
            SceneRepository scenes,
            SceneRunner runner,
            RuleValidator validator,
            RuleRepository rules) {
        this.scenes = scenes;
        this.runner = runner;
        this.validator = validator;
        this.rules = rules;
    }

    @GetMapping
    public List<SceneDto> list() {
        return scenes.findAll().stream().map(SceneDto::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('OWNER')")
    public SceneDto create(@RequestBody SceneRequest request) {
        validator.validateScene(request.name(), request.actions());
        long id = scenes.insert(request.name(), request.actions());
        return SceneDto.from(
                scenes.findById(id).orElseThrow(() -> new NotFoundException(NOT_FOUND)));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('OWNER')")
    public void delete(@PathVariable long id) {
        if (rules.referencingScene(id)) {
            throw new ApiException(HttpStatus.CONFLICT, "Bu sahne bir otomasyonda kullanılıyor");
        }
        if (!scenes.delete(id)) {
            throw new NotFoundException(NOT_FOUND);
        }
    }

    /** Ev sahibi ve üyeler sahne çalıştırabilir; çocuk hesabı evin tamamını değiştiremez. */
    @PostMapping("/{id}/run")
    @PreAuthorize("hasAnyRole('OWNER', 'MEMBER')")
    public SceneRunResult run(@PathVariable long id) {
        return runner.run(id);
    }
}
