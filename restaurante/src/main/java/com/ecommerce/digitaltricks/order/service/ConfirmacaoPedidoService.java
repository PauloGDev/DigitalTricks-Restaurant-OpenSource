package com.ecommerce.digitaltricks.order.service;

import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.customer.model.Cliente;
import com.ecommerce.digitaltricks.order.dto.pedido.PedidoDTO;
import com.ecommerce.digitaltricks.order.dto.pedido.PedidoRequestDTO;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/** A chave aleatória também é a credencial de recuperação; no banco ficam somente hashes. */
@Service
public class ConfirmacaoPedidoService {
    public static final String CABECALHO = "X-Pedido-Requisicao";
    private final PedidoRepository pedidos;
    private final PedidoFacadeService facade;
    private final ObjectMapper json;
    private final TransactionTemplate transacao;
    public ConfirmacaoPedidoService(PedidoRepository pedidos, PedidoFacadeService facade, ObjectMapper json, PlatformTransactionManager manager) {
        this.pedidos=pedidos; this.facade=facade; this.json=json; this.transacao=new TransactionTemplate(manager);
    }
    private static String hash(String value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    private static String chaveBanco(Empresa empresa, String chave) {
        if (chave == null || !chave.matches("[0-9a-f]{64}")) throw new IllegalArgumentException("Código de confirmação inválido.");
        return "checkout:" + hash(empresa.getId() + ":" + chave);
    }
    private PedidoDTO repetir(Pedido pedido, String conteudo, String chave) {
        if (!conteudo.equals(pedido.getConteudoConfirmacaoHash()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta tentativa já confirmou um pedido. Recupere o pedido anterior antes de iniciar outro.");
        return facade.toDTO(pedido, chave);
    }
    public PedidoDTO confirmar(Cliente cliente, Empresa empresa, PedidoRequestDTO request, String chave) {
        // Compatibilidade com integrações anteriores; o checkout atual sempre fornece a chave.
        if (chave == null) return facade.criarPedido(cliente, empresa, request);
        String chaveBanco=chaveBanco(empresa,chave);
        final String conteudo;
        try { conteudo=hash((cliente == null ? "visitante" : "cliente:"+cliente.getId()) + ":" + json.writeValueAsString(request)); }
        catch (JsonProcessingException e) { throw new IllegalArgumentException("Não foi possível ler o pedido.",e); }
        try {
            return transacao.execute(status -> pedidos.findByChaveLancamento(chaveBanco)
                .map(p -> repetir(p,conteudo,chave))
                .orElseGet(() -> facade.criarPedidoConfirmado(cliente,empresa,request,chaveBanco,conteudo,chave)));
        } catch (DataIntegrityViolationException concorrencia) {
            // A restrição UNIQUE resolve duas requisições simultâneas. A transação perdedora já foi revertida.
            return transacao.execute(status -> pedidos.findByChaveLancamento(chaveBanco)
                .map(p -> repetir(p,conteudo,chave)).orElseThrow(() -> concorrencia));
        }
    }
    public PedidoDTO recuperar(Empresa empresa, String chave) {
        String banco=chaveBanco(empresa,chave);
        return transacao.execute(status -> pedidos.findByChaveLancamento(banco)
            .map(p -> facade.toDTO(p,chave))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Confirmação não encontrada.")));
    }
}
