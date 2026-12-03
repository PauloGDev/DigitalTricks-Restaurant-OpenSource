package com.ecommerce.digitaltricks.config;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import com.ecommerce.digitaltricks.shared.security.JwtUtil;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.stereotype.Component;
import java.util.regex.Pattern;
@Component
public class WebSocketAuthChannelInterceptor implements ChannelInterceptor {
    private static final Pattern TOPIC = Pattern.compile("^/topic/empresas/(\\d+)/(pedidos|atendimento|mesas)$");
    private final JwtUtil jwtUtil;
    private final UserDetailsService users;
    private final EmpresaAccessService access;
    public WebSocketAuthChannelInterceptor(JwtUtil jwtUtil, UserDetailsService users, EmpresaAccessService access) {
        this.jwtUtil = jwtUtil; this.users = users; this.access = access;
    }
    @Override public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null) return message;
        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            String auth = accessor.getFirstNativeHeader("Authorization");
            if (auth == null || !auth.startsWith("Bearer ") || !jwtUtil.validateToken(auth.substring(7)))
                throw new IllegalArgumentException("Token inválido no WebSocket");
            if ("CLIENTE".equals(jwtUtil.extractAllClaims(auth.substring(7)).get("type"))) throw new IllegalArgumentException("Canal restrito à equipe");
            var user = users.loadUserByUsername(jwtUtil.extractUsername(auth.substring(7)));
            if (!user.isEnabled() || !user.isAccountNonLocked()) throw new IllegalArgumentException("Usuário inativo");
            accessor.setUser(new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
        }
        if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            var matcher = TOPIC.matcher(accessor.getDestination() == null ? "" : accessor.getDestination());
            if (accessor.getUser() == null || !matcher.matches()) throw new IllegalArgumentException("Canal não autorizado");
            var vinculo = access.exigirVinculo(accessor.getUser().getName(), Long.valueOf(matcher.group(1)));
            // Conversas de WhatsApp: entregador não acessa.
            if ("atendimento".equals(matcher.group(2)) && vinculo.getPapel() == com.ecommerce.digitaltricks.admin.enums.PapelEmpresa.ENTREGADOR)
                throw new IllegalArgumentException("Canal não autorizado");
        }
        if (StompCommand.SEND.equals(accessor.getCommand())) throw new IllegalArgumentException("Publicação não permitida");
        return message;
    }
}
