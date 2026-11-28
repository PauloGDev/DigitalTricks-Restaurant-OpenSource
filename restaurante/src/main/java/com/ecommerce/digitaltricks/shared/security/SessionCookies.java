package com.ecommerce.digitaltricks.shared.security;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
@Component
public class SessionCookies {
    @Value("${app.cookie-secure:false}") private boolean secure;
    public String value(String token,long days) { return ResponseCookie.from("geste_refresh",token).httpOnly(true).secure(secure)
        .sameSite("Lax").path("/api/auth").maxAge(java.time.Duration.ofDays(days)).build().toString(); }
}
