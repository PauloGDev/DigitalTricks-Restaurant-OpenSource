package com.ecommerce.digitaltricks.customer.controller;

import com.ecommerce.digitaltricks.customer.dto.ClienteAuthResponse;
import com.ecommerce.digitaltricks.customer.dto.ClienteLoginRequest;
import com.ecommerce.digitaltricks.customer.dto.ClienteRegisterRequest;
import com.ecommerce.digitaltricks.customer.model.Cliente;
import com.ecommerce.digitaltricks.customer.model.ClientePerfil;
import com.ecommerce.digitaltricks.customer.repository.ClienteRepository;
import com.ecommerce.digitaltricks.shared.security.JwtUtil;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/clientes/auth")
public class ClienteAuthController {

    private final ClienteRepository clienteRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authManager;
    private final JwtUtil jwtUtil;
    private final com.ecommerce.digitaltricks.customer.service.RecuperacaoSenhaClienteService recuperacao;

    public ClienteAuthController(
            ClienteRepository clienteRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authManager,
            JwtUtil jwtUtil,
            com.ecommerce.digitaltricks.customer.service.RecuperacaoSenhaClienteService recuperacao
    ) {
        this.clienteRepository = clienteRepository;
        this.passwordEncoder = passwordEncoder;
        this.authManager = authManager;
        this.jwtUtil = jwtUtil;
        this.recuperacao = recuperacao;
    }

    /** A loja (ou a plataforma) tem WhatsApp para enviar o código de recuperação? */
    @GetMapping("/recuperar-senha/disponivel")
    public java.util.Map<String, Object> recuperacaoDisponivel(@RequestParam(value = "restaurante", required = false) String restaurante) {
        return java.util.Map.of("disponivel", recuperacao.disponivel(restaurante));
    }

    /** Envia um código pelo WhatsApp. A resposta é igual com ou sem cadastro, para não revelar quais telefones têm conta. */
    @PostMapping("/recuperar-senha")
    public java.util.Map<String, Object> recuperarSenha(@RequestBody java.util.Map<String, String> corpo) {
        recuperacao.solicitar(corpo.get("telefone"), corpo.get("restaurante"));
        return java.util.Map.of("mensagem", "Se este telefone tiver cadastro, você vai receber um código no WhatsApp em instantes.");
    }

    /** Confere o código, troca a senha e já entra na conta. */
    @PostMapping("/redefinir-senha")
    public ResponseEntity<ClienteAuthResponse> redefinirSenha(@RequestBody java.util.Map<String, String> corpo) {
        Cliente cliente = recuperacao.redefinir(corpo.get("telefone"), corpo.get("codigo"), corpo.get("password"));
        String token = jwtUtil.generateClienteToken(cliente.getId(), cliente.getTelefone());
        return ResponseEntity.ok(new ClienteAuthResponse(token, cliente.getId(), cliente.getTelefone()));
    }

    private String normalizarTelefone(String telefone) {
        return telefone == null ? null : telefone.replaceAll("\\D", "");
    }

    /**
     * Primeiro acesso: nome, telefone e senha (e-mail opcional). Se o telefone já pediu sem login (conta sem
     * senha), a senha é criada nessa mesma conta. Os pedidos feitos sem login só entram no histórico quando o
     * navegador apresenta o código de acesso deles (POST /api/clientes/pedidos/vincular).
     */
    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody ClienteRegisterRequest req) {
        String telefone = normalizarTelefone(req.telefone());

        if (telefone == null || telefone.length() < 10 || telefone.length() > 13) {
            throw new IllegalArgumentException("Informe um telefone válido com DDD.");
        }
        if (req.nomeCompleto() == null || req.nomeCompleto().isBlank()) {
            throw new IllegalArgumentException("Informe seu nome.");
        }
        if (req.password() == null || req.password().length() < 6) {
            throw new IllegalArgumentException("A senha precisa ter pelo menos 6 caracteres.");
        }

        Cliente cliente = clienteRepository.findByTelefone(telefone).orElse(null);
        if (cliente != null && cliente.isSenhaDefinida()) {
            throw new IllegalArgumentException("Este telefone já tem cadastro. Entre com sua senha.");
        }
        if (cliente == null) {
            cliente = new Cliente();
            cliente.setTelefone(telefone);
            ClientePerfil novoPerfil = new ClientePerfil();
            novoPerfil.setCliente(cliente);
            novoPerfil.setTelefone(telefone);
            cliente.setPerfil(novoPerfil);
        }
        cliente.setPassword(passwordEncoder.encode(req.password()));
        cliente.setSenhaDefinida(true);

        ClientePerfil perfil = cliente.getPerfil();
        perfil.setNomeCompleto(req.nomeCompleto().trim());
        if (req.email() != null && !req.email().isBlank()) perfil.setEmail(req.email().trim());
        if (req.dataNascimento() != null) perfil.setDataNascimento(req.dataNascimento());
        if (req.genero() != null) perfil.setGenero(req.genero());

        cliente = clienteRepository.save(cliente);

        String token = jwtUtil.generateClienteToken(cliente.getId(), cliente.getTelefone());

        return ResponseEntity.ok(
                new ClienteAuthResponse(
                        token,
                        cliente.getId(),
                        cliente.getTelefone()
                )
        );
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody ClienteLoginRequest req) {
        String telefone = normalizarTelefone(req.telefone());

        if (telefone == null || telefone.isBlank()) {
            throw new IllegalArgumentException("Informe o telefone.");
        }

        if (req.password() == null || req.password().isBlank()) {
            throw new IllegalArgumentException("Informe a senha.");
        }

        Cliente cliente = clienteRepository.findByTelefone(telefone)
                .orElseThrow(() -> new org.springframework.security.authentication.BadCredentialsException("Credenciais inválidas"));

        if (!cliente.isSenhaDefinida())
            throw new IllegalArgumentException("Você ainda não criou uma senha. Faça o primeiro acesso com seu nome, telefone e uma senha.");
        if (cliente.getStatus()!=com.ecommerce.digitaltricks.admin.enums.StatusUsuario.ATIVO || !passwordEncoder.matches(req.password(),cliente.getPassword()))
            throw new org.springframework.security.authentication.BadCredentialsException("Credenciais inválidas");

        String token = jwtUtil.generateClienteToken(cliente.getId(), cliente.getTelefone());

        return ResponseEntity.ok(
                new ClienteAuthResponse(
                        token,
                        cliente.getId(),
                        cliente.getTelefone()
                )
        );
    }
}