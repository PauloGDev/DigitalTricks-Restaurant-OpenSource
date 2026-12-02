package com.ecommerce.digitaltricks.customer.service;

import com.ecommerce.digitaltricks.admin.enums.StatusUsuario;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.bot.model.NumeroWhatsapp;
import com.ecommerce.digitaltricks.bot.service.WhatsAppConexaoService;
import com.ecommerce.digitaltricks.bot.service.WhatsAppSenderService;
import com.ecommerce.digitaltricks.customer.model.Cliente;
import com.ecommerce.digitaltricks.customer.model.CodigoRecuperacaoSenha;
import com.ecommerce.digitaltricks.customer.repository.ClienteRepository;
import com.ecommerce.digitaltricks.customer.repository.CodigoRecuperacaoSenhaRepository;
import com.ecommerce.digitaltricks.shared.security.CifraSegredos;
import com.ecommerce.digitaltricks.shared.security.SessionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

/**
 * Recuperação de senha do cliente por código enviado no WhatsApp.
 *
 * <p>O código sai pelo WhatsApp da loja em que o cliente está (conectado no painel); sem ele, pelo número
 * da plataforma configurado no servidor. A resposta ao pedir o código é a mesma com ou sem cadastro,
 * para não revelar quais telefones têm conta.</p>
 */
@Service
public class RecuperacaoSenhaClienteService {
    private static final Logger log = LoggerFactory.getLogger(RecuperacaoSenhaClienteService.class);
    private static final SecureRandom ALEATORIO = new SecureRandom();
    static final Duration VALIDADE = Duration.ofMinutes(10);
    static final Duration JANELA_LIMITE = Duration.ofMinutes(15);
    static final int CODIGOS_POR_JANELA = 3;
    static final int TENTATIVAS = 5;
    private static final String INVALIDO = "Código inválido ou expirado. Peça um novo código.";

    private final ClienteRepository clientes;
    private final CodigoRecuperacaoSenhaRepository codigos;
    private final EmpresaRepository empresas;
    private final WhatsAppConexaoService conexao;
    private final WhatsAppSenderService sender;
    private final CifraSegredos cifra;
    private final PasswordEncoder passwordEncoder;
    private final SessionService sessoes;
    private final String plataformaPhoneId, plataformaToken, plataformaModelo, plataformaIdioma;

    public RecuperacaoSenhaClienteService(ClienteRepository clientes, CodigoRecuperacaoSenhaRepository codigos, EmpresaRepository empresas,
                                          WhatsAppConexaoService conexao, WhatsAppSenderService sender, CifraSegredos cifra,
                                          PasswordEncoder passwordEncoder, SessionService sessoes,
                                          @Value("${whatsapp.plataforma.phone-number-id:}") String plataformaPhoneId,
                                          @Value("${whatsapp.plataforma.token:}") String plataformaToken,
                                          @Value("${whatsapp.plataforma.modelo-codigo:}") String plataformaModelo,
                                          @Value("${whatsapp.plataforma.idioma:pt_BR}") String plataformaIdioma) {
        this.clientes = clientes;
        this.codigos = codigos;
        this.empresas = empresas;
        this.conexao = conexao;
        this.sender = sender;
        this.cifra = cifra;
        this.passwordEncoder = passwordEncoder;
        this.sessoes = sessoes;
        this.plataformaPhoneId = plataformaPhoneId;
        this.plataformaToken = plataformaToken;
        this.plataformaModelo = plataformaModelo;
        this.plataformaIdioma = plataformaIdioma;
    }

    private record Remetente(NumeroWhatsapp numeroLoja) {
        boolean daLoja() { return numeroLoja != null; }
    }

    /** WhatsApp da loja (se conectado) ou o da plataforma (se configurado). */
    private Optional<Remetente> remetente(String slug) {
        if (slug != null && !slug.isBlank()) {
            var daLoja = empresas.findBySlugIgnoreCase(slug.trim()).flatMap(e -> conexao.conectado(e.getId()));
            if (daLoja.isPresent()) return Optional.of(new Remetente(daLoja.get()));
        }
        if (!plataformaPhoneId.isBlank() && !plataformaToken.isBlank()) return Optional.of(new Remetente(null));
        return Optional.empty();
    }

    /** O WhatsApp está disponível para enviar códigos a partir desta loja? */
    public boolean disponivel(String slug) { return remetente(slug).isPresent(); }

    static String normalizarTelefone(String telefone) {
        String digitos = telefone == null ? "" : telefone.replaceAll("\\D", "");
        if (digitos.length() < 10 || digitos.length() > 13) throw new IllegalArgumentException("Informe um telefone com DDD.");
        return digitos;
    }

    @Transactional
    public void solicitar(String telefoneInformado, String slug) {
        String telefone = normalizarTelefone(telefoneInformado);
        Remetente remetente = remetente(slug).orElseThrow(() -> new IllegalArgumentException(
                "A recuperação pelo WhatsApp ainda não está disponível. Fale com o restaurante."));
        Cliente cliente = clientes.findByTelefone(telefone).orElse(null);
        if (cliente == null || cliente.getStatus() != StatusUsuario.ATIVO) return;
        Instant agora = Instant.now();
        if (codigos.countByClienteIdAndCriadoEmAfter(cliente.getId(), agora.minus(JANELA_LIMITE)) >= CODIGOS_POR_JANELA) return;

        codigos.invalidarAbertos(cliente.getId());
        String codigo = String.format("%06d", ALEATORIO.nextInt(1_000_000));
        CodigoRecuperacaoSenha registro = new CodigoRecuperacaoSenha();
        registro.setClienteId(cliente.getId());
        registro.setCodigoHash(cifra.hmac(cliente.getId() + ":" + codigo));
        registro.setCriadoEm(agora);
        registro.setExpiraEm(agora.plus(VALIDADE));
        codigos.save(registro);

        try {
            if (remetente.daLoja()) sender.enviarCodigo(remetente.numeroLoja(), telefone, codigo);
            else sender.enviarCodigo(plataformaPhoneId, plataformaToken, plataformaModelo, plataformaIdioma, telefone, codigo);
        } catch (WhatsAppSenderService.FalhaWhatsApp e) {
            // Mesma resposta para o cliente (não revela cadastro); a loja vê o erro no painel.
            log.warn("Falha ao enviar código de recuperação pelo WhatsApp: {}", e.getMessage());
            if (remetente.daLoja()) conexao.registrarFalha(remetente.numeroLoja().getId(), e.getMessage());
        }
    }

    /** Confere o código e troca a senha. Tentativas erradas ficam registradas mesmo com a exceção. */
    @Transactional(noRollbackFor = IllegalArgumentException.class)
    public Cliente redefinir(String telefoneInformado, String codigo, String novaSenha) {
        String telefone = normalizarTelefone(telefoneInformado);
        if (novaSenha == null || novaSenha.length() < 6) throw new IllegalArgumentException("A senha precisa ter pelo menos 6 caracteres.");
        String digitos = codigo == null ? "" : codigo.replaceAll("\\D", "");
        if (digitos.length() != 6) throw new IllegalArgumentException("Informe o código de 6 dígitos.");
        Cliente cliente = clientes.findByTelefone(telefone).orElseThrow(() -> new IllegalArgumentException(INVALIDO));
        Instant agora = Instant.now();
        CodigoRecuperacaoSenha registro = codigos.findFirstByClienteIdAndUsadoFalseOrderByCriadoEmDesc(cliente.getId())
                .filter(c -> c.getExpiraEm().isAfter(agora) && c.getTentativas() < TENTATIVAS)
                .orElseThrow(() -> new IllegalArgumentException(INVALIDO));

        boolean confere = MessageDigest.isEqual(
                registro.getCodigoHash().getBytes(StandardCharsets.UTF_8),
                cifra.hmac(cliente.getId() + ":" + digitos).getBytes(StandardCharsets.UTF_8));
        if (!confere) {
            registro.setTentativas(registro.getTentativas() + 1);
            if (registro.getTentativas() >= TENTATIVAS) registro.setUsado(true);
            codigos.save(registro);
            int restantes = TENTATIVAS - registro.getTentativas();
            throw new IllegalArgumentException(restantes > 0 ? "Código incorreto. Você tem mais " + restantes + " tentativa(s)." : INVALIDO);
        }

        registro.setUsado(true);
        codigos.save(registro);
        cliente.setPassword(passwordEncoder.encode(novaSenha));
        cliente.setSenhaDefinida(true);
        clientes.save(cliente);
        // Senha trocada: encerra as sessões abertas em outros aparelhos.
        sessoes.revokeUser(cliente.getTelefone());
        return clientes.findByTelefone(telefone).orElse(cliente);
    }
}
