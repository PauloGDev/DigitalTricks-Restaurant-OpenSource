package com.ecommerce.digitaltricks.shared.security;
import com.ecommerce.digitaltricks.admin.repository.*;
import com.ecommerce.digitaltricks.customer.repository.ClienteRepository;
import com.ecommerce.digitaltricks.admin.enums.StatusUsuario;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.security.*;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
@Service
public class SessionService {
    private final SessionTokenRepository sessions;
    private final UsuarioRepository users;
    private final ClienteRepository clients;
    private final UsuarioEmpresaRepository companies;
    private final JwtUtil jwt;
    public SessionService(SessionTokenRepository sessions, UsuarioRepository users, ClienteRepository clients, UsuarioEmpresaRepository companies, JwtUtil jwt) {
        this.sessions=sessions;this.users=users;this.clients=clients;this.companies=companies;this.jwt=jwt;
    }
    public static String randomToken() { byte[] bytes=new byte[32];new SecureRandom().nextBytes(bytes);return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes); }
    public static String hash(String value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch (Exception e) { throw new IllegalStateException(e); }
    }
    @Transactional public String create(String accessToken) {
        var claims=jwt.extractAllClaims(accessToken);
        return issue(claims.getSubject(),"CLIENTE".equals(claims.get("type"))?"CLIENTE":"STAFF",UUID.randomUUID().toString());
    }
    private String issue(String username,String type,String family) {
        String raw=randomToken();var session=new SessionToken();session.hash=hash(raw);session.username=username;
        session.type=type;session.family=family;session.expiresAt=Instant.now().plus(30,ChronoUnit.DAYS);sessions.save(session);return raw;
    }
    public record Rotation(String token,String refreshToken) {}
    @Transactional(noRollbackFor=BadCredentialsException.class)
    public Rotation rotate(String raw) {
        if (raw==null || raw.isBlank()) throw new BadCredentialsException("Sessão expirada");
        var session=sessions.lock(hash(raw)).orElseThrow(() -> new BadCredentialsException("Sessão expirada"));
        if (session.revoked || session.expiresAt.isBefore(Instant.now())) {
            sessions.revokeFamily(session.family);throw new BadCredentialsException("Sessão expirada");
        }
        String access;
        if (session.type.equals("CLIENTE")) {
            var client=clients.findByTelefone(session.username).orElseThrow(() -> new BadCredentialsException("Sessão inválida"));
            if (client.getStatus()!=StatusUsuario.ATIVO) throw new BadCredentialsException("Cliente inativo");
            access=jwt.generateClienteToken(client.getId(),client.getTelefone());
        } else {
            var user=users.findByUsername(session.username).orElseThrow(() -> new BadCredentialsException("Sessão inválida"));
            if (user.getStatus()!=StatusUsuario.ATIVO) throw new BadCredentialsException("Usuário inativo");
            Long company=companies.findFirstByUsuarioIdAndAtivoTrueOrderByIdAsc(user.getId()).map(v -> v.getEmpresa().getId()).orElse(null);
            access=jwt.generateToken(user.getId(),user.getUsername(),user.getRoles(),company);
        }
        session.revoked=true;sessions.save(session);
        return new Rotation(access,issue(session.username,session.type,session.family));
    }
    @Transactional public void logout(String raw) {
        if (raw!=null) sessions.lock(hash(raw)).ifPresent(s -> sessions.revokeFamily(s.family));
    }
    @Transactional public void revokeUser(String username) { sessions.revokeUser(username); }
}
