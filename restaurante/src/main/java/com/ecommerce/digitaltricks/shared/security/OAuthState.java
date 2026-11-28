package com.ecommerce.digitaltricks.shared.security;
@jakarta.persistence.Entity
public class OAuthState {
    @jakarta.persistence.Id public String hash;
    public Long empresaId;
    public java.time.Instant expiresAt;
}
