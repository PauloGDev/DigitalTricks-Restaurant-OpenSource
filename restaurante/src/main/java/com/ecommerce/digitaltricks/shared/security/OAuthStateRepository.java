package com.ecommerce.digitaltricks.shared.security;
public interface OAuthStateRepository extends org.springframework.data.jpa.repository.JpaRepository<OAuthState,String> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select s from OAuthState s where s.hash=:hash")
    java.util.Optional<OAuthState> lock(@org.springframework.data.repository.query.Param("hash") String hash);
}
