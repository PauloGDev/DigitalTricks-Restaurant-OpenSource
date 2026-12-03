package com.ecommerce.digitaltricks.notificacao.service;

import com.ecommerce.digitaltricks.bot.model.NumeroWhatsapp;
import com.ecommerce.digitaltricks.bot.service.AtendimentoService;
import com.ecommerce.digitaltricks.bot.service.WhatsAppConexaoService;
import com.ecommerce.digitaltricks.bot.service.WhatsAppSenderService;
import com.ecommerce.digitaltricks.notificacao.model.PreferenciaNotificacao;
import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import com.ecommerce.digitaltricks.order.enums.TipoEntrega;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.task.TaskExecutor;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;

/**
 * Avisa o cliente quando o pedido muda de situação, pelos canais que o restaurante escolheu.
 * Roda depois que a mudança é gravada, na fila de avisos: nunca atrasa nem desfaz a mudança de status.
 *
 * <p>WhatsApp: com o modelo de status aprovado na Meta, envia por ele; sem modelo, só envia
 * texto livre se o cliente escreveu para a loja nas últimas 24h (regra da Meta).
 * E-mail: só quando o cliente informou e-mail; falhas de SMTP ficam no log.</p>
 */
@Component
public class AvisoStatusPedidoCliente {
    private static final Logger log = LoggerFactory.getLogger(AvisoStatusPedidoCliente.class);

    /** Dados do pedido capturados na mudança de status (o aviso roda fora da transação). */
    public record StatusPedidoAlterado(Long pedidoId, Long empresaId, String nomeLoja, String nomeCliente, String telefone,
                                       String email, StatusPedido status, TipoEntrega tipoEntrega, Integer numeroMesa) {}

    /** Situação curta (variável {{4}} do modelo) e frase completa do aviso. */
    record Texto(String situacao, String frase) {}

    private final PreferenciaNotificacaoService preferencias;
    private final WhatsAppConexaoService conexao;
    private final WhatsAppSenderService sender;
    private final AtendimentoService atendimento;
    private final JavaMailSender mail;
    private final TaskExecutor fila;
    private final String remetente;

    public AvisoStatusPedidoCliente(PreferenciaNotificacaoService preferencias, WhatsAppConexaoService conexao,
                                    WhatsAppSenderService sender, AtendimentoService atendimento, JavaMailSender mail,
                                    @Qualifier("filaAvisosWhatsapp") TaskExecutor fila,
                                    @Value("${app.mail-from:noreply@localhost}") String remetente) {
        this.preferencias = preferencias;
        this.conexao = conexao;
        this.sender = sender;
        this.atendimento = atendimento;
        this.mail = mail;
        this.fila = fila;
        this.remetente = remetente;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void aoMudarStatus(StatusPedidoAlterado evento) {
        fila.execute(() -> avisar(evento));
    }

    void avisar(StatusPedidoAlterado e) {
        try {
            PreferenciaNotificacao p = preferencias.obter(e.empresaId());
            Texto texto = texto(e, p);
            if (texto == null) return;
            if (p.isClienteWhatsapp()) whatsapp(e, p, texto);
            if (p.isClienteEmail()) email(e, texto);
        } catch (Exception ex) {
            log.warn("Pedido {}: falha ao avisar o cliente da mudança para {}: {}", e.pedidoId(), e.status(), ex.getMessage());
        }
    }

    /** Texto do aviso, ou null quando esta mudança não gera aviso (ou o restaurante desligou). */
    static Texto texto(StatusPedidoAlterado e, PreferenciaNotificacao p) {
        boolean mesa = e.numeroMesa() != null || e.tipoEntrega() == TipoEntrega.MESA;
        boolean retirada = e.tipoEntrega() == TipoEntrega.RETIRADA && !mesa;
        boolean entrega = e.tipoEntrega() == TipoEntrega.DELIVERY;
        String qualMesa = e.numeroMesa() != null ? "a mesa " + e.numeroMesa() : "a sua mesa";
        String pedido = "seu pedido nº " + e.pedidoId() + " no " + e.nomeLoja();
        return switch (e.status()) {
            case EM_PREPARO -> p.isAvisarEmPreparo() ? new Texto("pedido aceito e em preparo", "👨‍🍳 Boa notícia! " + cap(pedido) + " foi aceito e já está sendo preparado.") : null;
            case PRONTO, AGUARDANDO_RETIRADA -> {
                if (!p.isAvisarPronto() || entrega) yield null; // no delivery, o próximo aviso é a saída para entrega
                if (mesa) yield new Texto("pedido pronto, indo para " + qualMesa, "🍽️ " + cap(pedido) + " está pronto e já vai para " + qualMesa + ".");
                yield new Texto("pedido pronto para retirada", "🛍️ " + cap(pedido) + " está pronto para retirada.");
            }
            case SAIU_PARA_ENTREGA -> p.isAvisarSaiuEntrega() ? new Texto("pedido saiu para entrega", "🛵 " + cap(pedido) + " saiu para entrega e logo chega até você.") : null;
            case ENTREGUE, RETIRADO -> {
                if (!p.isAvisarEntregue()) yield null;
                String como = mesa ? "foi servido" : (retirada || e.status() == StatusPedido.RETIRADO) ? "foi retirado" : "foi entregue";
                yield new Texto("pedido " + como.replace("foi ", ""), "✅ " + cap(pedido) + " " + como + ". Obrigado pela preferência!");
            }
            case CANCELADO -> p.isAvisarCancelado() ? new Texto("pedido cancelado", "❌ " + cap(pedido) + " foi cancelado. Se tiver dúvidas, responda esta mensagem.") : null;
            default -> null;
        };
    }

    private void whatsapp(StatusPedidoAlterado e, PreferenciaNotificacao p, Texto t) {
        if (e.telefone() == null || e.telefone().isBlank()) return;
        NumeroWhatsapp numero = conexao.conectado(e.empresaId()).orElse(null);
        if (numero == null) return;
        String modelo = p.getModeloStatusWhatsapp();
        boolean temModelo = modelo != null && !modelo.isBlank();
        if (!temModelo && !atendimento.janelaAberta(e.empresaId(), e.telefone())) {
            log.info("Pedido {}: sem modelo de status e fora da janela de 24h; aviso de {} pelo WhatsApp não enviado.", e.pedidoId(), e.status());
            return;
        }
        String nome = primeiroNome(e.nomeCliente());
        String mensagem = "Olá, " + nome + "! " + t.frase();
        String resposta = null, falha = null;
        try {
            resposta = temModelo
                    ? sender.enviarModelo(numero, e.telefone(), modelo, numero.getIdiomaModelo(),
                            List.of(nome, String.valueOf(e.pedidoId()), e.nomeLoja(), t.situacao()))
                    : sender.sendText(numero, e.telefone(), mensagem);
        } catch (WhatsAppSenderService.FalhaWhatsApp ex) {
            falha = ex.getMessage();
            conexao.registrarFalha(numero.getId(), "Aviso do pedido " + e.pedidoId() + ": " + falha);
        }
        atendimento.registrarAvisoAutomatico(e.empresaId(), e.telefone(), mensagem, resposta, falha);
    }

    private void email(StatusPedidoAlterado e, Texto t) {
        if (e.email() == null || e.email().isBlank()) return;
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(remetente);
            msg.setTo(e.email());
            msg.setSubject("Pedido nº " + e.pedidoId() + " — " + e.nomeLoja());
            msg.setText("Olá, " + primeiroNome(e.nomeCliente()) + "!\n\n" + t.frase() + "\n\n" + e.nomeLoja());
            mail.send(msg);
        } catch (Exception ex) {
            log.warn("Pedido {}: e-mail de aviso não enviado: {}", e.pedidoId(), ex.getMessage());
        }
    }

    static String primeiroNome(String nomeCompleto) {
        String n = nomeCompleto == null ? "" : nomeCompleto.trim();
        return n.isEmpty() ? "cliente" : n.split("\\s+")[0];
    }

    private static String cap(String s) { return s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1); }
}
