package com.ecommerce.digitaltricks.bot.service;

import com.ecommerce.digitaltricks.bot.model.NumeroWhatsapp;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.List;
import java.util.Locale;

/**
 * Confirma pelo WhatsApp o pedido feito no site, sem atrasar nem arriscar a criação do pedido:
 * roda depois que o pedido é gravado, na fila de avisos.
 *
 * <p>Fora da janela de 24h a Meta só entrega modelos aprovados. Por isso:</p>
 * <ul>
 *   <li>com o modelo de confirmação cadastrado no painel (categoria Utilidade), envia por ele;</li>
 *   <li>sem modelo, envia texto livre só se o cliente escreveu para a loja nas últimas 24h;</li>
 *   <li>caso contrário, não envia (a Meta recusaria).</li>
 * </ul>
 * Tudo que é enviado (ou falha) aparece no histórico do Atendimento.
 */
@Component
public class ConfirmacaoPedidoWhatsApp {
    private static final Logger log = LoggerFactory.getLogger(ConfirmacaoPedidoWhatsApp.class);

    /** Dados do pedido capturados no momento da criação (o aviso roda fora da transação). */
    public record PedidoCriado(Long pedidoId, Long empresaId, String nomeLoja, String nomeCliente, String telefone, BigDecimal total) {}

    /** Texto do modelo a cadastrar na Meta (mostrado no painel): as variáveis seguem esta ordem. */
    public static final String TEXTO_MODELO = "Olá, {{1}}! Recebemos seu pedido nº {{2}} no {{3}}. Total: {{4}}. Avisaremos por aqui quando houver novidades.";

    private final WhatsAppConexaoService conexao;
    private final WhatsAppSenderService sender;
    private final AtendimentoService atendimento;
    private final TaskExecutor fila;

    public ConfirmacaoPedidoWhatsApp(WhatsAppConexaoService conexao, WhatsAppSenderService sender, AtendimentoService atendimento,
                                     @Qualifier("filaAvisosWhatsapp") TaskExecutor fila) {
        this.conexao = conexao;
        this.sender = sender;
        this.atendimento = atendimento;
        this.fila = fila;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void aoCriarPedido(PedidoCriado pedido) {
        fila.execute(() -> confirmar(pedido));
    }

    void confirmar(PedidoCriado p) {
        try {
            NumeroWhatsapp numero = conexao.conectado(p.empresaId()).orElse(null);
            if (numero == null || p.telefone() == null || p.telefone().isBlank()) return;

            String nome = primeiroNome(p.nomeCliente());
            String total = moeda(p.total());
            String texto = "✅ Olá, " + nome + "! Recebemos seu pedido nº " + p.pedidoId() + " no " + p.nomeLoja()
                    + ".\nTotal: " + total + "\nAvisaremos por aqui quando houver novidades.";
            String modelo = numero.getModeloConfirmacao();
            boolean temModelo = modelo != null && !modelo.isBlank();
            if (!temModelo && !atendimento.janelaAberta(p.empresaId(), p.telefone())) {
                log.info("Pedido {}: sem modelo de confirmação e fora da janela de 24h; aviso pelo WhatsApp não enviado.", p.pedidoId());
                return;
            }

            String resposta = null, falha = null;
            try {
                resposta = temModelo
                        ? sender.enviarModelo(numero, p.telefone(), modelo, numero.getIdiomaModelo(),
                                List.of(nome, String.valueOf(p.pedidoId()), p.nomeLoja(), total))
                        : sender.sendText(numero, p.telefone(), texto);
            } catch (WhatsAppSenderService.FalhaWhatsApp e) {
                falha = e.getMessage();
                conexao.registrarFalha(numero.getId(), "Confirmação do pedido " + p.pedidoId() + ": " + falha);
            }
            atendimento.registrarAvisoAutomatico(p.empresaId(), p.telefone(), texto, resposta, falha);
        } catch (Exception e) {
            log.warn("Pedido {}: falha ao confirmar pelo WhatsApp: {}", p.pedidoId(), e.getMessage());
        }
    }

    static String primeiroNome(String nomeCompleto) {
        String n = nomeCompleto == null ? "" : nomeCompleto.trim();
        if (n.isEmpty()) return "cliente";
        return n.split("\\s+")[0];
    }

    static String moeda(BigDecimal valor) {
        return NumberFormat.getCurrencyInstance(Locale.forLanguageTag("pt-BR")).format(valor == null ? BigDecimal.ZERO : valor).replace(' ', ' ');
    }
}
