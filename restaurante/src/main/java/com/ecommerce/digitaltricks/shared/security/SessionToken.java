package com.ecommerce.digitaltricks.shared.security;
import jakarta.persistence.*;
import java.time.Instant;
@Entity
@Table(name="session_token")
public class SessionToken {
    @Id public String hash;
    @Column(nullable=false) public String username;
    @Column(nullable=false) public String type;
    @Column(nullable=false) public String family;
    @Column(nullable=false) public Instant expiresAt;
    public boolean revoked;
}
