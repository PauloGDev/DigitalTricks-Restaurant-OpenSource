package com.ecommerce.digitaltricks.shared.security;
@org.springframework.stereotype.Service
@org.springframework.transaction.annotation.Transactional
public class OAuthStateService {
    private final OAuthStateRepository states;private final EmpresaAccessService access;
    public OAuthStateService(OAuthStateRepository states,EmpresaAccessService access){this.states=states;this.access=access;}
    public String issue(Long empresaId,String username){access.exigirGestao(username,empresaId);String raw=SessionService.randomToken();var s=new OAuthState();s.hash=SessionService.hash(raw);s.empresaId=empresaId;s.expiresAt=java.time.Instant.now().plusSeconds(600);states.save(s);return raw;}
    public Long consume(String raw){if(raw==null)throw new IllegalArgumentException("Autorização inválida");var s=states.lock(SessionService.hash(raw)).orElseThrow(()->new IllegalArgumentException("Autorização inválida"));if(s.expiresAt.isBefore(java.time.Instant.now()))throw new IllegalArgumentException("Autorização expirada");states.delete(s);return s.empresaId;}
}
