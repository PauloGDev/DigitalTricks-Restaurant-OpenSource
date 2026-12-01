package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.model.*;
import com.ecommerce.digitaltricks.admin.repository.*;
import com.ecommerce.digitaltricks.customer.model.*;
import com.ecommerce.digitaltricks.customer.repository.*;
import com.ecommerce.digitaltricks.order.enums.*;
import com.ecommerce.digitaltricks.order.model.*;
import com.ecommerce.digitaltricks.order.repository.*;
import com.ecommerce.digitaltricks.order.service.*;
import com.ecommerce.digitaltricks.product.model.*;
import com.ecommerce.digitaltricks.product.repository.*;
import com.ecommerce.digitaltricks.shared.security.JwtUtil;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Regras de cobrança: conta recebedora correta e nenhuma cobrança duplicada. O Mercado Pago é simulado. */
@SpringBootTest @AutoConfigureMockMvc @Transactional
class PagamentosTest {
    @Autowired MockMvc mvc;
    @Autowired EmpresaRepository empresas; @Autowired ClienteRepository clientes; @Autowired ProdutoRepository produtos; @Autowired PedidoRepository pedidos;
    @Autowired JwtUtil jwt;
    @MockitoBean JavaMailSender mail;
    @MockitoBean MercadoPagoService mp;
    Empresa empresa; Cliente cliente; Produto produto; String token;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        empresa = new Empresa(); empresa.setNomeFantasia("p" + s); empresa.setCnpj("p" + s); empresa.setSlug("p" + s);
        empresa.setLatitude(-3.7); empresa.setLongitude(-38.5); empresa.setTaxaEntregaFixa(8d); empresa.setAceitaDelivery(true); empresa.setAceitaRetirada(true);
        empresa = empresas.saveAndFlush(empresa);
        cliente = new Cliente(); cliente.setTelefone("87" + Math.abs(s.hashCode())); cliente.setPassword("test");
        var perfil = new ClientePerfil(); perfil.setCliente(cliente); perfil.setNomeCompleto("Maria Pagadora"); perfil.setTelefone(cliente.getTelefone()); perfil.setEmail("maria@test.local"); cliente.setPerfil(perfil);
        clientes.saveAndFlush(cliente);
        token = jwt.generateClienteToken(cliente.getId(), cliente.getTelefone());
        produto = new Produto(); produto.setEmpresa(empresa); produto.setNome("Pizza"); produto.setPrecoBase(new BigDecimal("30.00")); produto.setSlug("pizza"); produtos.saveAndFlush(produto);
    }

    Pedido pedido(TipoPagamento tipo) {
        var p = new Pedido(); p.setEmpresa(empresa); p.setCliente(cliente); p.setNomeCompleto("Maria Pagadora"); p.setTipoEntrega(TipoEntrega.RETIRADA);
        p.setTipoPagamento(tipo); p.setStatusPagamento(StatusPagamento.PENDENTE); p.setStatus(StatusPedido.AGUARDANDO_PAGAMENTO);
        p.setTotal(new BigDecimal("30")); p.setSubtotal(new BigDecimal("30")); p.setCpf("52998224725");
        p.setItens(new ArrayList<>(List.of(new ItemPedido(produto, produto.getNome(), 1, new BigDecimal("30"), null))));
        return pedidos.saveAndFlush(p);
    }
    ResultActions cartao(Pedido p, String tipo, String cpf) throws Exception {
        String corpo = "{\"token\":\"tok_teste\",\"installments\":1,\"paymentMethodId\":\"visa\",\"paymentTypeId\":\"" + tipo + "\"" + (cpf == null ? "" : ",\"cpf\":\"" + cpf + "\"") + "}";
        return mvc.perform(post("/api/pagamentos/" + p.getId() + "/cartao").header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON).content(corpo));
    }
    ResultActions pix(Pedido p) throws Exception {
        return mvc.perform(post("/api/pagamentos/" + p.getId() + "/pix").header("Authorization", "Bearer " + token));
    }
    void nenhumaCobranca() {
        verify(mp, never()).criarCartaoComItens(any(), any(), any(), anyDouble(), any(), anyInt(), any(), any(), any(), any(), any(), any(), any(), any());
        verify(mp, never()).criarPix(any(), any(), any(), any(), any(), any());
        verify(mp, never()).criarPix(any(), any(), any(), any(), any(), any(), any());
    }

    @Test void historicoDoClienteTrazDadosParaRetomarPagamento() throws Exception {
        var p = pedido(TipoPagamento.PIX);
        mvc.perform(get("/api/pedidos/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.id == " + p.getId() + ")].tipoPagamento").value("PIX"))
            .andExpect(jsonPath("$[?(@.id == " + p.getId() + ")].empresaId").value(empresa.getId().intValue()));
    }

    @Test void pixExpiradoGeraNovaTentativaEPrimeiraMantemAChaveOriginal() throws Exception {
        when(mp.recebeOnline(any())).thenReturn(true);
        when(mp.criarPix(any(), any(), any(), any(), any(), any(), any())).thenReturn(Map.of("id", 888, "status", "pending"));
        var primeiro = pedido(TipoPagamento.PIX);
        pix(primeiro).andExpect(status().isOk());
        verify(mp).criarPix(any(), eq(String.valueOf(primeiro.getId())), any(), any(), any(), any(), isNull());
        var expirado = pedido(TipoPagamento.PIX); expirado.setMpPaymentId("777"); expirado.setMpStatus("cancelled"); expirado.setPixPayload("qr-vencido"); pedidos.saveAndFlush(expirado);
        pix(expirado).andExpect(status().isOk()).andExpect(jsonPath("$.mpPaymentId").value("888"));
        verify(mp).criarPix(any(), eq(String.valueOf(expirado.getId())), any(), any(), any(), any(), eq("apos-777"));
    }

    @Test void pedidoComPixOuCartaoERecusadoQuandoLojaNaoRecebeOnline() throws Exception {
        when(mp.recebeOnline(any())).thenReturn(false);
        long antes = pedidos.count();
        String corpo = "{\"tipoEntrega\":\"RETIRADA\",\"tipoPagamento\":\"PIX\",\"cpf\":\"52998224725\",\"itens\":[{\"produtoId\":" + produto.getId() + ",\"quantidade\":1}]}";
        mvc.perform(post("/api/restaurantes/" + empresa.getSlug() + "/pedidos").header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON).content(corpo))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value(MercadoPagoService.SEM_PAGAMENTO_ONLINE));
        assertEquals(antes, pedidos.count(), "não pode sobrar pedido impossível de pagar");
    }

    @Test void lojaSemContaNaoCobraNaContaDaPlataforma() throws Exception {
        when(mp.recebeOnline(any())).thenReturn(false);
        cartao(pedido(TipoPagamento.CREDIT_CARD), "credit_card", null).andExpect(status().isConflict());
        pix(pedido(TipoPagamento.PIX)).andExpect(status().isConflict());
        nenhumaCobranca();
    }

    @Test void pedidoJaPagoOuCanceladoNaoECobradoDeNovo() throws Exception {
        when(mp.recebeOnline(any())).thenReturn(true);
        var pago = pedido(TipoPagamento.CREDIT_CARD); pago.setStatusPagamento(StatusPagamento.APROVADO); pedidos.saveAndFlush(pago);
        cartao(pago, "credit_card", null).andExpect(status().isConflict());
        var cancelado = pedido(TipoPagamento.PIX); cancelado.setStatus(StatusPedido.CANCELADO); pedidos.saveAndFlush(cancelado);
        pix(cancelado).andExpect(status().isConflict());
        nenhumaCobranca();
    }

    @Test void cartaoEmAnaliseNaoGeraSegundaCobranca() throws Exception {
        when(mp.recebeOnline(any())).thenReturn(true);
        var p = pedido(TipoPagamento.CREDIT_CARD); p.setMpPaymentId("999"); p.setMpStatus("in_process"); pedidos.saveAndFlush(p);
        cartao(p, "credit_card", null).andExpect(status().isConflict());
        nenhumaCobranca();
    }

    @Test void debitoNaoCobraPedidoDePagamentoNaEntrega() throws Exception {
        when(mp.recebeOnline(any())).thenReturn(true);
        cartao(pedido(TipoPagamento.PAY_ON_DELIVERY), "debit_card", null).andExpect(status().isBadRequest());
        nenhumaCobranca();
    }

    @Test void pixPendenteDevolveOMesmoQrCode() throws Exception {
        when(mp.recebeOnline(any())).thenReturn(true);
        var p = pedido(TipoPagamento.PIX); p.setMpPaymentId("777"); p.setMpStatus("pending"); p.setPixPayload("00020126-qr-existente"); pedidos.saveAndFlush(p);
        pix(p).andExpect(status().isOk()).andExpect(jsonPath("$.pixPayload").value("00020126-qr-existente")).andExpect(jsonPath("$.mpPaymentId").value("777"));
        nenhumaCobranca();
    }

    @Test void cartaoEnviaCpfRealDoFormularioENuncaUmFicticio() throws Exception {
        when(mp.recebeOnline(any())).thenReturn(true);
        when(mp.criarCartaoComItens(any(), any(), any(), anyDouble(), any(), anyInt(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(Map.of("id", 555, "status", "approved", "status_detail", "accredited"));
        var comCpfDoForm = pedido(TipoPagamento.CREDIT_CARD);
        cartao(comCpfDoForm, "credit_card", "11144477735").andExpect(status().isOk());
        verify(mp).criarCartaoComItens(any(), eq(String.valueOf(comCpfDoForm.getId())), any(), anyDouble(), eq("tok_teste"), anyInt(), any(), any(), eq("11144477735"), any(), any(), any(), any(), any());
        var semCpf = pedido(TipoPagamento.CREDIT_CARD); semCpf.setCpf(null); pedidos.saveAndFlush(semCpf);
        cartao(semCpf, "credit_card", null).andExpect(status().isOk());
        verify(mp, never()).criarCartaoComItens(any(), any(), any(), anyDouble(), any(), anyInt(), any(), any(), eq("00000000000"), any(), any(), any(), any(), any());
    }
}
