package com.ecommerce.digitaltricks.bot.service;

import com.ecommerce.digitaltricks.bot.enums.EstadoBot;
import com.ecommerce.digitaltricks.bot.model.Conversa;
import com.ecommerce.digitaltricks.bot.model.NumeroWhatsapp;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.text.Normalizer;
import java.util.Locale;

/**
 * Bot de atendimento do WhatsApp.
 *
 * <ul>
 *   <li>Primeira mensagem do cliente: responde com o link do restaurante para fazer o pedido.</li>
 *   <li>Mensagens seguintes: repete o link e oferece falar com um atendente (responder 1).</li>
 *   <li>Com atendente pedido, ou conversa assumida pela equipe no painel, o bot fica em silêncio até a
 *       equipe devolver a conversa.</li>
 * </ul>
 */
@Service
public class BotFlowService {

    private final AtendimentoService atendimento;
    private final String frontendUrl;

    public BotFlowService(AtendimentoService atendimento,
                          @Value("${app.frontend-url:http://localhost:5173}") String frontendUrl) {
        this.atendimento = atendimento;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    public void handle(Conversa conversa, String texto, NumeroWhatsapp numero) {
        EstadoBot estado = conversa.getEstado() == null ? EstadoBot.INICIO : conversa.getEstado();
        switch (estado) {
            // Uma pessoa está (ou vai estar) no atendimento: a mensagem já aparece no painel.
            case AGUARDANDO_HUMANO, EM_ATENDIMENTO -> { }
            case MENU_PRINCIPAL -> responderNovamente(conversa, texto, numero);
            default -> boasVindas(conversa, numero);
        }
    }

    /** Link do cardápio do restaurante, onde o cliente faz o pedido. */
    String linkDoRestaurante(NumeroWhatsapp numero) {
        return frontendUrl + "/restaurante/" + numero.getEmpresa().getSlug();
    }

    private void boasVindas(Conversa c, NumeroWhatsapp numero) {
        atendimento.enviarDoBot(c.getId(), numero,
                "👋 Olá! Bem-vindo(a) ao " + numero.getEmpresa().getNomeFantasia() + ".\n\n"
                        + "🛒 Faça seu pedido por aqui:\n" + linkDoRestaurante(numero));
        atendimento.alterarEstado(c.getId(), EstadoBot.MENU_PRINCIPAL);
    }

    private void responderNovamente(Conversa c, String texto, NumeroWhatsapp numero) {
        if (querAtendente(texto)) {
            atendimento.enviarDoBot(c.getId(), numero, "👨‍💼 Certo! Já avisei a equipe. Em instantes alguém continua a conversa por aqui.");
            atendimento.solicitarAtendente(c.getId());
            return;
        }
        atendimento.enviarDoBot(c.getId(), numero,
                "🛒 Para fazer seu pedido, acesse:\n" + linkDoRestaurante(numero) + "\n\n"
                        + "👨‍💼 Precisa falar com um atendente? Responda *1*.");
    }

    /** "1" ou um pedido explícito por uma pessoa. */
    static boolean querAtendente(String texto) {
        String t = texto == null ? "" : Normalizer.normalize(texto.trim().toLowerCase(Locale.ROOT), Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return t.equals("1") || t.contains("atendente") || t.contains("humano") || t.contains("falar com alguem") || t.contains("falar com uma pessoa");
    }
}
