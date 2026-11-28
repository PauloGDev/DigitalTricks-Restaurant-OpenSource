package com.ecommerce.digitaltricks.shared.security;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import org.springframework.beans.factory.annotation.Value;
import java.util.Map;
@RestController
@RequestMapping("/api/auth")
public class SessionController {
    private final SessionService sessions;private final SessionCookies cookies;
    @Value("${app.frontend-url:http://localhost:5173}") private String frontend;
    public SessionController(SessionService sessions,SessionCookies cookies) { this.sessions=sessions;this.cookies=cookies; }
    private void origin(String origin) {
        if (origin!=null && !origin.equals(frontend.replaceAll("/+$",""))) throw new org.springframework.security.access.AccessDeniedException("Origem inválida");
    }
    @PostMapping("/refresh") public ResponseEntity<?> refresh(@CookieValue(value="geste_refresh",required=false) String cookie,@RequestHeader(value="Origin",required=false) String origin) {
        origin(origin);var result=sessions.rotate(cookie);
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE,cookies.value(result.refreshToken(),30)).body(Map.of("token",result.token()));
    }
    @PostMapping("/logout") public ResponseEntity<?> logout(@CookieValue(value="geste_refresh",required=false) String cookie,@RequestHeader(value="Origin",required=false) String origin) {
        origin(origin);sessions.logout(cookie);return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE,cookies.value("",0)).build();
    }
}
