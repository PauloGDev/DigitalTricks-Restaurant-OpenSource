package com.ecommerce.digitaltricks.bot.service;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.bot.model.NumeroWhatsapp;
import com.ecommerce.digitaltricks.bot.repository.NumeroWhatsappRepository;
import com.ecommerce.digitaltricks.shared.exception.NotFoundException;
import com.ecommerce.digitaltricks.shared.security.CifraSegredos;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

/** Conexão do WhatsApp (API oficial da Meta) feita pela loja no painel. */
@Service
public class WhatsAppConexaoService {
    private final NumeroWhatsappRepository numeros;
    private final EmpresaRepository empresas;
    private final WhatsAppSenderService sender;
    private final CifraSegredos cifra;
    private final String webhookBase;
    private final boolean webhookPronto;

    public WhatsAppConexaoService(NumeroWhatsappRepository numeros, EmpresaRepository empresas, WhatsAppSenderService sender,
                                  CifraSegredos cifra,
                                  @Value("${app.backend-url:http://localhost:8080}") String webhookBase,
                                  @Value("${whatsapp.verify.token:}") String verifyToken,
                                  @Value("${whatsapp.app-secret:}") String appSecret) {
        this.numeros = numeros;
        this.empresas = empresas;
        this.sender = sender;
        this.cifra = cifra;
        this.webhookBase = webhookBase.replaceAll("/+$", "");
        this.webhookPronto = !verifyToken.isBlank() && !appSecret.isBlank();
    }

    public record DadosConexao(String phoneNumberId, String token, String modeloCodigo, String idiomaModelo, String modeloConfirmacao) {}

    public Optional<NumeroWhatsapp> conectado(Long empresaId) {
        return numeros.findByEmpresaId(empresaId).filter(n -> Boolean.TRUE.equals(n.getAtivo()) && n.getToken() != null);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> status(Long empresaId) {
        Map<String, Object> r = new LinkedHashMap<>();
        Optional<NumeroWhatsapp> numero = conectado(empresaId);
        r.put("conectado", numero.isPresent());
        r.put("envioAtivo", sender.envioAtivo());
        r.put("webhookUrl", webhookBase + "/webhooks/whatsapp");
        r.put("webhookConfiguradoNoServidor", webhookPronto);
        r.put("textoModeloConfirmacao", ConfirmacaoPedidoWhatsApp.TEXTO_MODELO);
        numero.ifPresent(n -> {
            r.put("numero", n.getNumero());
            r.put("nomeVerificado", n.getNomeVerificado());
            r.put("phoneNumberId", n.getPhoneNumberId());
            r.put("modeloCodigo", n.getModeloCodigo());
            r.put("idiomaModelo", n.getIdiomaModelo());
            r.put("modeloConfirmacao", n.getModeloConfirmacao());
            r.put("conectadoEm", n.getConectadoEm());
            r.put("ultimoErro", n.getUltimoErro());
        });
        return r;
    }

    /** Confere o número e o token na Meta e guarda a conexão (token cifrado). Sem token, mantém o já salvo. */
    @Transactional
    public Map<String, Object> conectar(Long empresaId, DadosConexao dados) {
        String phoneNumberId = dados.phoneNumberId() == null ? "" : dados.phoneNumberId().trim();
        if (!phoneNumberId.matches("\\d{6,30}")) throw new IllegalArgumentException("Informe o identificador do número (Phone Number ID) com apenas dígitos.");
        Empresa empresa = empresas.findById(empresaId).orElseThrow(() -> new NotFoundException("Restaurante não encontrado"));
        NumeroWhatsapp numero = numeros.findByEmpresaId(empresaId).orElseGet(NumeroWhatsapp::new);
        String token = dados.token() == null || dados.token().isBlank() ? null : dados.token().trim();
        if (token == null) {
            if (numero.getToken() == null || !phoneNumberId.equals(numero.getPhoneNumberId()))
                throw new IllegalArgumentException("Informe o token de acesso.");
            token = cifra.abrir(numero.getToken());
        }
        numeros.findByPhoneNumberId(phoneNumberId)
                .filter(outro -> !outro.getEmpresa().getId().equals(empresaId))
                .ifPresent(outro -> { throw new IllegalArgumentException("Este número já está conectado a outro restaurante."); });

        WhatsAppSenderService.InfoNumero info;
        try {
            info = sender.consultarNumero(phoneNumberId, token);
        } catch (WhatsAppSenderService.FalhaWhatsApp e) {
            throw new IllegalArgumentException(e.getMessage());
        }
        numero.setEmpresa(empresa);
        numero.setPhoneNumberId(phoneNumberId);
        numero.setToken(cifra.cifrar(token));
        numero.setNumero(info.numero());
        numero.setNomeVerificado(info.nomeVerificado());
        numero.setModeloCodigo(dados.modeloCodigo() == null || dados.modeloCodigo().isBlank() ? null : dados.modeloCodigo().trim());
        numero.setIdiomaModelo(dados.idiomaModelo() == null || dados.idiomaModelo().isBlank() ? "pt_BR" : dados.idiomaModelo().trim());
        numero.setModeloConfirmacao(dados.modeloConfirmacao() == null || dados.modeloConfirmacao().isBlank() ? null : dados.modeloConfirmacao().trim());
        numero.setAtivo(true);
        numero.setConectadoEm(Instant.now());
        numero.setUltimoErro(null);
        numeros.save(numero);
        return status(empresaId);
    }

    /** Mensagem de teste para confirmar que o envio funciona. */
    @Transactional
    public Map<String, Object> testar(Long empresaId, String para) {
        String telefone = para == null ? "" : para.replaceAll("\\D", "");
        if (telefone.length() < 10 || telefone.length() > 13) throw new IllegalArgumentException("Informe um telefone com DDD para o teste.");
        NumeroWhatsapp numero = conectado(empresaId).orElseThrow(() -> new IllegalArgumentException("Conecte o WhatsApp antes de testar."));
        if (!sender.envioAtivo()) return Map.of("enviado", false, "mensagem", "Envio desativado neste servidor (modo local). Nada foi enviado.");
        try {
            sender.sendText(numero, telefone, "✅ Teste da Geste: o WhatsApp do " + numero.getEmpresa().getNomeFantasia() + " está conectado.");
            numero.setUltimoErro(null);
            return Map.of("enviado", true, "mensagem", "Mensagem de teste enviada.");
        } catch (WhatsAppSenderService.FalhaWhatsApp e) {
            numero.setUltimoErro(e.getMessage());
            throw new IllegalArgumentException(e.getMessage()
                    + " Dica: fora de uma conversa iniciada pelo cliente nas últimas 24h, a Meta só entrega mensagens de modelos aprovados.");
        }
    }

    /** Desconecta e apaga o token guardado. */
    @Transactional
    public Map<String, Object> desconectar(Long empresaId) {
        numeros.findByEmpresaId(empresaId).ifPresent(n -> {
            n.setAtivo(false);
            n.setToken(null);
            n.setUltimoErro(null);
            numeros.save(n);
        });
        return status(empresaId);
    }

    /** Registra a falha de envio para a loja ver no painel (transação própria: vale mesmo se a operação em volta desfizer). */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.REQUIRES_NEW)
    public void registrarFalha(Long numeroId, String mensagem) {
        numeros.findById(numeroId).ifPresent(n -> { n.setUltimoErro(mensagem); numeros.save(n); });
    }
}
