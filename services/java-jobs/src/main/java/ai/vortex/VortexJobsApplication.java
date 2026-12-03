package ai.vortex;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.web.bind.annotation.*;

@SpringBootApplication
@RestController
class VortexJobsApplication {
    public static void main(String[] args) {
        SpringApplication.run(VortexJobsApplication.class, args);
    }

    @GetMapping("/health")
    Map<String, String> health() {
        return Map.of("service", "vortex-java-jobs", "status", "ok");
    }

    @PostMapping("/internal/jobs")
    Map<String, String> enqueue(@RequestBody JobRequest request) {
        if (request.type() == null || request.type().isBlank()) {
            throw new IllegalArgumentException("job type is required");
        }
        // Contract scaffold: connect a durable queue before enabling production traffic.
        return Map.of("id", UUID.randomUUID().toString(), "type", request.type(),
                      "status", "accepted", "createdAt", Instant.now().toString());
    }

    record JobRequest(String type, Map<String, Object> payload) {}
}
