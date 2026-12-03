package com.ecommerce.digitaltricks.bot.service;

import com.ecommerce.digitaltricks.bot.model.Conversa;
import com.ecommerce.digitaltricks.bot.model.MensagemProcessada;
import com.ecommerce.digitaltricks.bot.model.NumeroWhatsapp;
import com.ecommerce.digitaltricks.bot.repository.MensagemProcessadaRepository;
import com.ecommerce.digitaltricks.bot.repository.NumeroWhatsappRepository;
import jakarta.transaction.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
public class WhatsAppService {

    private static final Logger log = LoggerFactory.getLogger(WhatsAppService.class);

    private final ConversationService conversationService;
    private final BotFlowService botFlowService;
    private final NumeroWhatsappRepository numeroWhatsappRepository;
    private final MensagemProcessadaRepository mensagemRepository;
    private final AtendimentoService atendimentoService;

    public WhatsAppService(
            ConversationService conversationService,
            BotFlowService botFlowService,
            NumeroWhatsappRepository numeroWhatsappRepository,
            MensagemProcessadaRepository mensagemRepository,
            AtendimentoService atendimentoService
    ) {
        this.conversationService = conversationService;
        this.botFlowService = botFlowService;
        this.numeroWhatsappRepository = numeroWhatsappRepository;
        this.mensagemRepository = mensagemRepository;
        this.atendimentoService = atendimentoService;
    }

    private boolean marcarComoProcessada(String messageId) {
        try {
            mensagemRepository.saveAndFlush(new MensagemProcessada(messageId));
            return true;
        } catch (Exception e) {
            log.info("Mensagem duplicada ou já processada: {}", messageId);
            return false;
        }
    }

    private void processarMensagem(Map<String, Object> msg, NumeroWhatsapp numero, Long empresaId, Map<String, String> nomes) {
        String messageId = (String) msg.get("id");
        if (messageId == null || messageId.isBlank()) return;

        if (!marcarComoProcessada(messageId)) return;

        String telefone = (String) msg.get("from");
        if (telefone == null || telefone.isBlank()) return;

        telefone = telefone.replaceAll("[^0-9]", "");
        if (telefone.length() < 10) return;

        String texto = textoDa(msg);
        if (texto == null || texto.isBlank()) return;

        Conversa conversa = conversationService.findOrCreate(telefone, empresaId);
        // Guarda no histórico (aparece no painel) antes de o bot decidir se responde.
        conversa = atendimentoService.registrarEntrada(conversa.getId(), texto, nomes.get(telefone), midiaDa(msg));
        botFlowService.handle(conversa, texto, numero);
    }

    /** Texto da mensagem; outros tipos viram um aviso legível no histórico. */
    @SuppressWarnings("unchecked")
    private static String textoDa(Map<String, Object> msg) {
        String tipo = String.valueOf(msg.get("type"));
        if ("text".equals(tipo)) {
            Map<String, Object> textObj = (Map<String, Object>) msg.get("text");
            return textObj == null ? null : (String) textObj.get("body");
        }
        if ("button".equals(tipo)) {
            Map<String, Object> botao = (Map<String, Object>) msg.get("button");
            return botao == null ? null : (String) botao.get("text");
        }
        if ("interactive".equals(tipo)) {
            // Resposta a um botão ou a uma lista enviada pelo bot: vale o título do que foi tocado.
            Map<String, Object> interativo = (Map<String, Object>) msg.get("interactive");
            if (interativo == null) return null;
            Object escolha = interativo.get("button_reply") != null ? interativo.get("button_reply") : interativo.get("list_reply");
            return escolha instanceof Map<?, ?> m && m.get("title") != null ? String.valueOf(m.get("title")) : "[resposta de botão]";
        }
        Map<String, Object> conteudo = msg.get(tipo) instanceof Map<?, ?> c ? (Map<String, Object>) c : Map.of();
        String legenda = conteudo.get("caption") == null ? "" : "\n" + conteudo.get("caption");
        return switch (tipo) {
            case "image" -> "📷 Foto" + legenda;
            case "audio" -> "🎤 Áudio";
            case "video" -> "🎬 Vídeo" + legenda;
            case "document" -> "📄 " + (conteudo.get("filename") == null ? "Documento" : conteudo.get("filename")) + legenda;
            case "location" -> "📍 [localização]";
            case "sticker" -> "[figurinha]";
            case "contacts" -> "👤 [contato]";
            default -> "[mensagem do tipo " + tipo + "]";
        };
    }

    /** Mídia da mensagem (foto, áudio, vídeo, documento, figurinha): id na Meta para abrir no painel. */
    @SuppressWarnings("unchecked")
    static AtendimentoService.MidiaRecebida midiaDa(Map<String, Object> msg) {
        String tipo = String.valueOf(msg.get("type"));
        if (!List.of("image", "audio", "video", "document", "sticker").contains(tipo)) return null;
        if (!(msg.get(tipo) instanceof Map<?, ?> c)) return null;
        Map<String, Object> conteudo = (Map<String, Object>) c;
        Object id = conteudo.get("id");
        if (id == null) return null;
        Object nome = conteudo.get("filename");
        return new AtendimentoService.MidiaRecebida(String.valueOf(id), String.valueOf(conteudo.getOrDefault("mime_type", "")), nome == null ? null : String.valueOf(nome));
    }

    /** Aviso de status (enviada, entregue, lida, falhou) de uma mensagem enviada pela loja. */
    @SuppressWarnings("unchecked")
    private void processarStatus(Map<String, Object> st) {
        try {
            String wamid = (String) st.get("id");
            String status = (String) st.get("status");
            String motivo = null;
            if (st.get("errors") instanceof List<?> erros && !erros.isEmpty() && erros.get(0) instanceof Map<?, ?> erro) {
                Object detalhe = erro.get("error_data") instanceof Map<?, ?> dados ? dados.get("details") : null;
                Object titulo = erro.get("title") != null ? erro.get("title") : erro.get("message");
                motivo = String.valueOf(detalhe != null ? detalhe : titulo != null ? titulo : "erro " + erro.get("code"));
            }
            atendimentoService.atualizarStatus(wamid, status, motivo);
        } catch (Exception e) {
            log.warn("Status do WhatsApp não processado: {}", e.getMessage());
        }
    }

    /** Nome do perfil de cada remetente, enviado pela Meta em value.contacts. */
    @SuppressWarnings("unchecked")
    private static Map<String, String> nomesDosContatos(Map<String, Object> value) {
        Map<String, String> nomes = new java.util.HashMap<>();
        Object lista = value.get("contacts");
        if (!(lista instanceof List<?> contatos)) return nomes;
        for (Object item : contatos) {
            if (!(item instanceof Map<?, ?> contato)) continue;
            Object waId = contato.get("wa_id");
            Object perfil = contato.get("profile");
            if (waId != null && perfil instanceof Map<?, ?> p && p.get("name") != null)
                nomes.put(String.valueOf(waId).replaceAll("[^0-9]", ""), String.valueOf(p.get("name")));
        }
        return nomes;
    }

    public void processWebhook(Map<String, Object> payload) {
        try {
            if (payload == null || !payload.containsKey("entry")) return;

            List<Map<String, Object>> entries = (List<Map<String, Object>>) payload.get("entry");
            if (entries == null) return;

            for (Map<String, Object> entry : entries) {
                List<Map<String, Object>> changes = (List<Map<String, Object>>) entry.get("changes");
                if (changes == null) continue;

                for (Map<String, Object> change : changes) {
                    Map<String, Object> value = (Map<String, Object>) change.get("value");
                    if (value == null) continue;

                    Map<String, Object> metadata = (Map<String, Object>) value.get("metadata");
                    if (metadata == null) continue;

                    String phoneNumberId = (String) metadata.get("phone_number_id");
                    if (phoneNumberId == null || phoneNumberId.isBlank()) continue;

                    NumeroWhatsapp numero = numeroWhatsappRepository
                            .findByPhoneNumberId(phoneNumberId)
                            .orElse(null);

                    if (numero == null || Boolean.FALSE.equals(numero.getAtivo())) {
                        log.warn("Número não configurado ou inativo: {}", phoneNumberId);
                        continue;
                    }

                    Long empresaId = numero.getEmpresa().getId();
                    if (!com.ecommerce.digitaltricks.plano.PlanoService.permite(numero.getEmpresa(), com.ecommerce.digitaltricks.plano.Recurso.WHATSAPP, java.time.Instant.now())) {
                        log.info("WhatsApp fora do plano da empresa {}; mensagem ignorada", empresaId);
                        continue;
                    }

                    // Status das mensagens enviadas pela loja (enviada, entregue, lida, falhou).
                    if (value.get("statuses") instanceof List<?> statuses)
                        for (Object st : statuses) if (st instanceof Map<?, ?> mapa) processarStatus((Map<String, Object>) mapa);

                    List<Map<String, Object>> messages = (List<Map<String, Object>>) value.get("messages");
                    if (messages == null || messages.isEmpty()) continue;

                    Map<String, String> nomes = nomesDosContatos(value);
                    for (Map<String, Object> msg : messages) {
                        processarMensagem(msg, numero, empresaId, nomes);
                    }
                }
            }

        } catch (Exception e) {
            log.error("Erro webhook WhatsApp", e);
        }
    }
}