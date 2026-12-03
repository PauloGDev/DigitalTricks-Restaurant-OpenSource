package com.ecommerce.digitaltricks.bot.service;

import com.ecommerce.digitaltricks.bot.enums.EstadoBot;
import com.ecommerce.digitaltricks.bot.model.Conversa;
import com.ecommerce.digitaltricks.bot.model.NumeroWhatsapp;
import com.ecommerce.digitaltricks.order.service.AgendaPedidoService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.text.Normalizer;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Bot de atendimento do WhatsApp.
 *
 * <ul>
 *   <li>Primeira mensagem do cliente: responde com o botão "Ver cardápio e pedir" (link do restaurante).</li>
 *   <li>Mensagens seguintes: repete o link e oferece o botão "Falar com atendente" (ou responder 1).</li>
 *   <li>Com a loja fechada, avisa quando ela abre (o cliente ainda pode ver o cardápio).</li>
 *   <li>Se o WhatsApp recusar os botões, a mesma resposta vai em texto simples.</li>
 *   <li>Com atendente pedido, ou conversa assumida pela equipe no painel, o bot fica em silêncio até a
 *       equipe devolver a conversa.</li>
 * </ul>
 */
@Service
public class BotFlowService {

    static final String ID_ATENDENTE = "ATENDENTE";

    private final AtendimentoService atendimento;
    private final AgendaPedidoService agenda;
    private final String frontendUrl;

    public BotFlowService(AtendimentoService atendimento, AgendaPedidoService agenda,
                          @Value("${app.frontend-url:http://localhost:5173}") String frontendUrl) {
        this.atendimento = atendimento;
        this.agenda = agenda;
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

    /** Aviso de loja fechada para somar à resposta (vazio com a loja aberta). */
    String avisoFechado(NumeroWhatsapp numero) {
        var f = agenda.funcionamento(numero.getEmpresa(), Instant.now());
        if (f.aberto()) return "";
        return "\n\n⏰ Estamos fechados agora" + (f.proximaAbertura() != null ? " e abrimos " + f.proximaAbertura() : "")
                + ". Você já pode ver o cardápio pelo link.";
    }

    private void boasVindas(Conversa c, NumeroWhatsapp numero) {
        String link = linkDoRestaurante(numero);
        String corpo = "👋 Olá! Bem-vindo(a) ao " + numero.getEmpresa().getNomeFantasia() + ".\n\n"
                + "🛒 Veja o cardápio e faça seu pedido pelo botão abaixo." + avisoFechado(numero);
        String texto = corpo.replace("pelo botão abaixo.", "por aqui:\n" + link);
        Map<String, Object> botaoLink = Map.of(
                "type", "cta_url",
                "body", Map.of("text", corpo),
                "action", Map.of("name", "cta_url", "parameters", Map.of("display_text", "Ver cardápio e pedir", "url", link)));
        atendimento.enviarDoBot(c.getId(), numero, corpo + "\n\n🔗 [Ver cardápio e pedir] " + link,
                new AtendimentoService.Interativo(botaoLink, texto));
        atendimento.alterarEstado(c.getId(), EstadoBot.MENU_PRINCIPAL);
    }

    private void responderNovamente(Conversa c, String texto, NumeroWhatsapp numero) {
        if (querAtendente(texto)) {
            atendimento.enviarDoBot(c.getId(), numero, "👨‍💼 Certo! Já avisei a equipe. Em instantes alguém continua a conversa por aqui.");
            atendimento.solicitarAtendente(c.getId());
            return;
        }
        String corpo = "🛒 Para fazer seu pedido, acesse:\n" + linkDoRestaurante(numero) + avisoFechado(numero);
        Map<String, Object> botoes = Map.of(
                "type", "button",
                "body", Map.of("text", corpo),
                "action", Map.of("buttons", List.of(Map.of("type", "reply", "reply", Map.of("id", ID_ATENDENTE, "title", "Falar com atendente")))));
        atendimento.enviarDoBot(c.getId(), numero, corpo + "\n\n[Falar com atendente]",
                new AtendimentoService.Interativo(botoes, corpo + "\n\n👨‍💼 Precisa falar com um atendente? Responda *1*."));
    }

    /** "1" ou um pedido explícito por uma pessoa. */
    static boolean querAtendente(String texto) {
        String t = texto == null ? "" : Normalizer.normalize(texto.trim().toLowerCase(Locale.ROOT), Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return t.equals("1") || t.contains("atendente") || t.contains("humano") || t.contains("falar com alguem") || t.contains("falar com uma pessoa");
    }
}
