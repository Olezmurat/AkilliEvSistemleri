package com.homepilot.demo;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

/**
 * Sunum rehberindeki adım tablosu paneldeki adımlarla (DemoScenario) aynı sırada ve adla kalmalı.
 */
class RehberTest {

    static final Path REHBER = Path.of("..", "docs", "sunum", "REHBER.md");
    static final Pattern ROW = Pattern.compile("^\\| (\\d) \\| ([^|]+?) \\|", Pattern.MULTILINE);

    @Test
    void rehberMatchesScenario() throws Exception {
        assertThat(REHBER).exists();
        String text = Files.readString(REHBER, StandardCharsets.UTF_8);
        Matcher m = ROW.matcher(text);
        List<String> titles = new java.util.ArrayList<>();
        while (m.find()) {
            assertThat(Integer.parseInt(m.group(1))).isEqualTo(titles.size() + 1);
            titles.add(m.group(2).trim());
        }
        assertThat(titles).isEqualTo(DemoScenario.STEPS.stream().map(DemoStep::title).toList());
    }
}
