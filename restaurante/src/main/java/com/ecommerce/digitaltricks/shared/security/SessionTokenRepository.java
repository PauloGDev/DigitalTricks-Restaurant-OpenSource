package com.ecommerce.digitaltricks.shared.security;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;
public interface SessionTokenRepository extends JpaRepository<SessionToken,String> {
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from SessionToken s where s.hash=:hash")
    Optional<SessionToken> lock(@Param("hash") String hash);
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update SessionToken s set s.revoked=true where s.family=:family")
    void revokeFamily(@Param("family") String family);
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update SessionToken s set s.revoked=true where s.username=:username")
    void revokeUser(@Param("username") String username);
}
