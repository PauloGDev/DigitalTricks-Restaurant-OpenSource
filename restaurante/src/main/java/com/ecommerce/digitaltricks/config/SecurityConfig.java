package com.ecommerce.digitaltricks.config;

import com.ecommerce.digitaltricks.shared.security.JwtAuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
/**
 * Define a politica de seguranca HTTP da aplicacao.
 *
 * <p>Esta configuracao separa o que e publico, o que exige cliente autenticado
 * e o que fica restrito ao painel administrativo, sempre em modelo stateless
 * com JWT.</p>
 */
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthFilter) {
        this.jwtAuthFilter = jwtAuthFilter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> {})
                .sessionManagement(session ->
                        session.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                .authorizeHttpRequests(auth -> auth

                        // preflight
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                        // autenticação / integrações públicas
                        .requestMatchers(
                                "/api/clientes/auth/**",
                                "/api/mercadopago/webhook",
                                "/api/webhooks/mercadopago/**",
                                "/api/melhorenvio/**",
                                "/api/mercadopago/**",
                                "/api/empresas/mp/callback",
                                "/webhooks/whatsapp", "/api/auth/forgot-password", "/api/auth/reset-password",
                                "/api/auth/refresh", "/api/auth/logout"
                        ).permitAll()

                        .requestMatchers("/h2-console/**").denyAll()

                        .requestMatchers("/ws", "/ws/**").permitAll()

                        .requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/register").permitAll()

                        // checkout legado, se ainda existir
                        .requestMatchers(HttpMethod.POST, "/api/checkout").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/checkout/**").permitAll()

                        // =========================
                        // PÚBLICO NOVO POR SLUG
                        // =========================
                        .requestMatchers("/api/public/restaurantes/*/carrinho/**").permitAll()
                        // Cliente na mesa (QR Code): chamar o garçom e pedir a conta, sem login.
                        .requestMatchers(HttpMethod.POST, "/api/public/restaurantes/*/mesas/*/chamar-garcom", "/api/public/restaurantes/*/mesas/*/pedir-conta").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/public/restaurantes/**").permitAll()

                        // =========================
                        // PÚBLICO LEGADO POR EMPRESA_ID
                        // (mantenha só se ainda estiver usando)
                        // =========================
                        .requestMatchers(HttpMethod.GET, "/api/public/empresas/**").permitAll()

                        // =========================
                        // CARRINHO DO CLIENTE POR SLUG
                        // =========================
                        .requestMatchers("/api/restaurantes/*/carrinho/**").hasAnyRole("CLIENTE", "ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/restaurantes/{slug}/carrinho/cupom/aplicar").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/restaurantes/{slug}/carrinho/cupom/remover").authenticated()
                        .requestMatchers("/api/restaurantes/{slug}/carrinho/**").authenticated()

                        // =========================
                        // PAGAMENTOS DO CLIENTE
                        // =========================
                        // Pagamento: dono logado OU código de acesso do pedido (conferido no PagamentoController).
                        .requestMatchers("/api/pagamentos/**").permitAll()

                        // Chave pública MP (deve vir ANTES de /api/empresas/** com ADMIN sozinha)
                        .requestMatchers(HttpMethod.GET, "/api/empresas/*/mp/public-key").permitAll()

                        // =========================
                        // PEDIDO DO CLIENTE POR SLUG
                        // =========================
                        // Pedido sem login: nome, telefone e endereço vêm no corpo; com login de cliente, usa a conta.
                        .requestMatchers(HttpMethod.POST, "/api/restaurantes/*/pedidos", "/api/restaurantes/*/pedidos/previa").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/public/pedidos/*").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/public/restaurantes/*/frete").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/cep/*").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/clientes/pedidos/vincular").hasRole("CLIENTE")
                        .requestMatchers(HttpMethod.GET, "/api/restaurantes/*/pedidos/me").hasAnyRole("CLIENTE", "ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/restaurantes/*/pedidos/fidelidade").hasAnyRole("CLIENTE", "ADMIN")
                        .requestMatchers(HttpMethod.PATCH, "/api/restaurantes/*/recompensas-fidelidade/*/resgatar").hasRole("CLIENTE")
                        .requestMatchers(HttpMethod.GET, "/api/restaurantes/*/niveis-fidelidade").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/restaurantes/*/recompensas-fidelidade/**").permitAll()

                        // =========================
                        // PEDIDOS DO USUÁRIO
                        // =========================
                        .requestMatchers("/api/pedidos/admin/**").hasAnyRole("ADMIN", "GERENTE", "FUNCIONARIO", "SUPER_ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/pedidos/me").hasAnyRole("CLIENTE", "ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/pedidos/*").hasAnyRole("CLIENTE", "ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/pedidos/*/status").hasAnyRole("CLIENTE", "ADMIN")

                        // este endpoint NÃO é público de verdade, pois valida usuário autenticado
                        .requestMatchers(HttpMethod.GET, "/api/pedidos/public/**").hasAnyRole("CLIENTE", "ADMIN")

                        // criação legado por empresaId/body, se ainda existir
                        .requestMatchers(HttpMethod.POST, "/api/pedidos/criar").hasAnyRole("CLIENTE", "ADMIN")

                        // =========================
                        // PERFIL / ENDEREÇOS / USUÁRIO LOGADO
                        // =========================
                        .requestMatchers(HttpMethod.GET, "/api/usuarios/me").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/clientes/me").authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/clientes/me").authenticated()
                        .requestMatchers("/api/enderecos/me/**").hasAnyRole("CLIENTE", "ADMIN")
                        .requestMatchers("/api/perfis/me/**").hasAnyRole("CLIENTE", "ADMIN")
                        .requestMatchers("/api/payment/**").hasAnyRole("CLIENTE", "ADMIN")

                        // =========================
                        // ÁREA PRIVADA DA EMPRESA
                        // =========================
                        .requestMatchers("/api/empresas/**").hasAnyRole("ADMIN", "GERENTE", "FUNCIONARIO", "SUPER_ADMIN")
                        .requestMatchers("/api/usuarios/**").hasRole("SUPER_ADMIN")
                        .requestMatchers("/api/admin/**").hasAnyRole("ADMIN", "GERENTE", "SUPER_ADMIN")
                        .requestMatchers("/api/categorias/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/produtos/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/produtos/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/produtos/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/perfis/**").hasRole("ADMIN")

                        .anyRequest().authenticated()
                )
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }
}
