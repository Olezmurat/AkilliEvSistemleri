package com.homepilot.stream;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.event.EventBus;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

class SseHubTest {

    /** Gönderilen veriyi kaydeden ya da hata fırlatan sahte emitter. */
    static class RecordingEmitter extends SseEmitter {
        final List<String> sent = new ArrayList<>();
        final boolean broken;

        RecordingEmitter(boolean broken) {
            this.broken = broken;
        }

        @Override
        public void send(SseEventBuilder builder) throws IOException {
            if (broken) {
                throw new IOException("istemci gitti");
            }
            Set<DataWithMediaType> parts = builder.build();
            StringBuilder sb = new StringBuilder();
            for (DataWithMediaType p : parts) {
                sb.append(p.getData());
            }
            sent.add(sb.toString());
        }

        @Override
        public void send(Object object, MediaType mediaType) throws IOException {
            throw new UnsupportedOperationException();
        }
    }

    final SseHub hub = new SseHub(new EventBus(), Runnable::run);

    @Test
    void broadcastReachesAllEmitters() {
        RecordingEmitter a = new RecordingEmitter(false);
        RecordingEmitter b = new RecordingEmitter(false);
        hub.add(a);
        hub.add(b);

        hub.broadcast("device.updated", java.util.Map.of("id", 1));

        assertThat(a.sent)
                .singleElement()
                .asString()
                .contains("event:device.updated")
                .contains("data:");
        assertThat(b.sent).hasSize(1);
    }

    @Test
    void failedEmitterIsRemovedOthersStillReceive() {
        RecordingEmitter ok = new RecordingEmitter(false);
        RecordingEmitter broken = new RecordingEmitter(true);
        hub.add(broken);
        hub.add(ok);

        hub.broadcast("device.updated", java.util.Map.of("id", 1));
        hub.broadcast("device.updated", java.util.Map.of("id", 2));

        assertThat(ok.sent).hasSize(2);
        assertThat(hub.connectionCount()).isEqualTo(1);
    }

    @Test
    void heartbeatSendsCommentToEveryone() {
        RecordingEmitter a = new RecordingEmitter(false);
        hub.add(a);
        hub.heartbeat();
        assertThat(a.sent).singleElement().asString().startsWith(":ping");
    }
}
