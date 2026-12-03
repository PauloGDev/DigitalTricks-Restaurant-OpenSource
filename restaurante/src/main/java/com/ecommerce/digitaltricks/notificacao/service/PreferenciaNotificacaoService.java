package com.ecommerce.digitaltricks.notificacao.service;

import com.ecommerce.digitaltricks.bot.model.NumeroWhatsapp;
import com.ecommerce.digitaltricks.bot.service.WhatsAppConexaoService;
import com.ecommerce.digitaltricks.notificacao.model.PreferenciaNotificacao;
import com.ecommerce.digitaltricks.notificacao.repository.PreferenciaNotificacaoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/** Lê e grava as preferências de aviso ao cliente de cada restaurante. */
@Service
public class PreferenciaNotificacaoService {

    /** Texto do modelo a cadastrar na Meta (mostrado no painel); as variáveis seguem esta ordem. */
    public static final String TEXTO_MODELO_STATUS = "Olá, {{1}}! Atualização do seu pedido nº {{2}} no {{3}}: {{4}}";

    public record Dados(Boolean clienteWhatsapp, Boolean clienteEmail, Boolean avisarEmPreparo, Boolean avisarPronto,
                        Boolean avisarSaiuEntrega, Boolean avisarEntregue, Boolean avisarCancelado, String modeloStatusWhatsapp,
                        Integer minutosAlertaAceite, Integer minutosAlertaPreparo, Integer minutosAlertaEntrega) {
        public Dados(Boolean clienteWhatsapp, Boolean clienteEmail, Boolean avisarEmPreparo, Boolean avisarPronto,
                     Boolean avisarSaiuEntrega, Boolean avisarEntregue, Boolean avisarCancelado, String modeloStatusWhatsapp,
                     Integer minutosAlertaAceite) {
            this(clienteWhatsapp, clienteEmail, avisarEmPreparo, avisarPronto, avisarSaiuEntrega, avisarEntregue, avisarCancelado,
                    modeloStatusWhatsapp, minutosAlertaAceite, null, null);
        }
    }

    private final PreferenciaNotificacaoRepository repositorio;
    private final WhatsAppConexaoService whatsapp;

    public PreferenciaNotificacaoService(PreferenciaNotificacaoRepository repositorio, WhatsAppConexaoService whatsapp) {
        this.repositorio = repositorio;
        this.whatsapp = whatsapp;
    }

    @Transactional(readOnly = true)
    public PreferenciaNotificacao obter(Long empresaId) {
        return repositorio.findByEmpresaId(empresaId).orElseGet(() -> PreferenciaNotificacao.padrao(empresaId));
    }

    @Transactional
    public Map<String, Object> salvar(Long empresaId, Dados d) {
        if (d == null) throw new IllegalArgumentException("Informe as preferências.");
        PreferenciaNotificacao p = repositorio.findByEmpresaId(empresaId).orElseGet(() -> PreferenciaNotificacao.padrao(empresaId));
        if (d.clienteWhatsapp() != null) p.setClienteWhatsapp(d.clienteWhatsapp());
        if (d.clienteEmail() != null) p.setClienteEmail(d.clienteEmail());
        if (d.avisarEmPreparo() != null) p.setAvisarEmPreparo(d.avisarEmPreparo());
        if (d.avisarPronto() != null) p.setAvisarPronto(d.avisarPronto());
        if (d.avisarSaiuEntrega() != null) p.setAvisarSaiuEntrega(d.avisarSaiuEntrega());
        if (d.avisarEntregue() != null) p.setAvisarEntregue(d.avisarEntregue());
        if (d.avisarCancelado() != null) p.setAvisarCancelado(d.avisarCancelado());
        if (d.modeloStatusWhatsapp() != null) {
            String modelo = d.modeloStatusWhatsapp().trim();
            if (!modelo.isEmpty() && !modelo.matches("[a-z0-9_]{1,512}"))
                throw new IllegalArgumentException("O nome do modelo usa só letras minúsculas, números e _ (como na Meta).");
            p.setModeloStatusWhatsapp(modelo.isEmpty() ? null : modelo);
        }
        if (d.minutosAlertaAceite() != null) {
            if (d.minutosAlertaAceite() < 0 || d.minutosAlertaAceite() > 240)
                throw new IllegalArgumentException("O aviso de pedido parado aceita de 0 (desligado) a 240 minutos.");
            p.setMinutosAlertaAceite(d.minutosAlertaAceite());
        }
        if (d.minutosAlertaPreparo() != null) {
            if (d.minutosAlertaPreparo() < 0 || d.minutosAlertaPreparo() > 600)
                throw new IllegalArgumentException("O aviso de atraso no preparo aceita de 0 (desligado) a 600 minutos.");
            p.setMinutosAlertaPreparo(d.minutosAlertaPreparo());
        }
        if (d.minutosAlertaEntrega() != null) {
            if (d.minutosAlertaEntrega() < 0 || d.minutosAlertaEntrega() > 600)
                throw new IllegalArgumentException("O aviso de atraso na entrega aceita de 0 (desligado) a 600 minutos.");
            p.setMinutosAlertaEntrega(d.minutosAlertaEntrega());
        }
        p.setAtualizadoEm(Instant.now());
        repositorio.save(p);
        return paraTela(p);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> paraTela(Long empresaId) { return paraTela(obter(empresaId)); }

    private Map<String, Object> paraTela(PreferenciaNotificacao p) {
        NumeroWhatsapp numero = whatsapp.conectado(p.getEmpresaId()).orElse(null);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("clienteWhatsapp", p.isClienteWhatsapp());
        m.put("clienteEmail", p.isClienteEmail());
        m.put("avisarEmPreparo", p.isAvisarEmPreparo());
        m.put("avisarPronto", p.isAvisarPronto());
        m.put("avisarSaiuEntrega", p.isAvisarSaiuEntrega());
        m.put("avisarEntregue", p.isAvisarEntregue());
        m.put("avisarCancelado", p.isAvisarCancelado());
        m.put("modeloStatusWhatsapp", p.getModeloStatusWhatsapp() == null ? "" : p.getModeloStatusWhatsapp());
        m.put("textoModeloStatus", TEXTO_MODELO_STATUS);
        m.put("minutosAlertaAceite", p.getMinutosAlertaAceite());
        m.put("minutosAlertaPreparo", p.getMinutosAlertaPreparo());
        m.put("minutosAlertaEntrega", p.getMinutosAlertaEntrega());
        m.put("whatsappConectado", numero != null);
        m.put("atualizadoEm", p.getAtualizadoEm());
        return m;
    }
}
