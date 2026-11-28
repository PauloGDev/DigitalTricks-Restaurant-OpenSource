package com.ecommerce.digitaltricks.shared.security;
import com.ecommerce.digitaltricks.admin.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
@Service
public class PasswordRecoveryService {
    private final UsuarioRepository users;private final JavaMailSender mail;private final PasswordEncoder encoder;private final SessionService sessions;
    @Value("${app.frontend-url:http://localhost:5173}") private String frontend;
    @Value("${app.mail-from:noreply@localhost}") private String from;
    public PasswordRecoveryService(UsuarioRepository users,JavaMailSender mail,PasswordEncoder encoder,SessionService sessions) {this.users=users;this.mail=mail;this.encoder=encoder;this.sessions=sessions;}
    @Transactional public void request(String email) {
        users.findByEmail(email).ifPresent(user -> {
            String raw=SessionService.randomToken();user.setResetToken(SessionService.hash(raw));user.setResetTokenExpiresAt(Instant.now().plusSeconds(1800));users.save(user);
            SimpleMailMessage msg=new SimpleMailMessage();msg.setFrom(from);msg.setTo(user.getEmail());msg.setSubject("Recuperação de senha — Geste");
            msg.setText("Para alterar sua senha, acesse em até 30 minutos: "+frontend.replaceAll("/+$","")+"/reset-password?token="+raw+"\nSe não solicitou, ignore esta mensagem.");mail.send(msg);
        });
    }
    @Transactional public void reset(String raw,String password) {
        if (password==null || password.length()<8 || password.length()>72) throw new IllegalArgumentException("A senha deve ter entre 8 e 72 caracteres");
        var user=users.findByResetToken(SessionService.hash(raw)).orElseThrow(() -> new IllegalArgumentException("Token inválido ou expirado"));
        if (user.getResetTokenExpiresAt()==null || !user.getResetTokenExpiresAt().isAfter(Instant.now())) throw new IllegalArgumentException("Token inválido ou expirado");
        user.setPassword(encoder.encode(password));user.setResetToken(null);user.setResetTokenExpiresAt(null);users.save(user);sessions.revokeUser(user.getUsername());
    }
}
