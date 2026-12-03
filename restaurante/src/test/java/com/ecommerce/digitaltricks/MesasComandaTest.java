package com.ecommerce.digitaltricks;

import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.model.Usuario;
import com.ecommerce.digitaltricks.admin.model.UsuarioEmpresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioEmpresaRepository;
import com.ecommerce.digitaltricks.admin.repository.UsuarioRepository;
import com.ecommerce.digitaltricks.customer.service.EnderecoGeocodingService;
import com.ecommerce.digitaltricks.order.enums.StatusPagamento;
import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import com.ecommerce.digitaltricks.order.enums.TipoEntrega;
import com.ecommerce.digitaltricks.order.enums.TipoPagamento;
import com.ecommerce.digitaltricks.order.model.ItemPedido;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.service.MercadoPagoService;
import com.ecommerce.digitaltricks.product.model.Produto;
import com.ecommerce.digitaltricks.product.repository.ProdutoRepository;
import com.ecommerce.digitaltricks.shared.security.JwtUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Mesas: comanda, chamado do garçom, pedido de conta pelo cliente e fechamento pela equipe. */
@SpringBootTest @AutoConfigureMockMvc
class MesasComandaTest {
    @Autowired MockMvc mvc;
    @Autowired EmpresaRepository empresas; @Autowired UsuarioRepository usuarios; @Autowired UsuarioEmpresaRepository vinculos;
    @Autowired ProdutoRepository produtos; @Autowired PedidoRepository pedidos; @Autowired JwtUtil jwt;
    @MockitoBean JavaMailSender mail; @MockitoBean MercadoPagoService mp; @MockitoBean EnderecoGeocodingService geocoding;
    @MockitoBean SimpMessagingTemplate messaging;
    Empresa empresa, outra; Produto produto; String dono, atendente, entregador, donoOutra, base, publico;

    @BeforeEach void setup() {
        String s = UUID.randomUUID().toString().substring(0, 8);
        empresa = empresa("me" + s); outra = empresa("mo" + s);
        dono = membro(empresa, "dono" + s, PapelEmpresa.DONO);
        atendente = membro(empresa, "atend" + s, PapelEmpresa.ATENDENTE);
        entregador = membro(empresa, "entreg" + s, PapelEmpresa.ENTREGADOR);
        donoOutra = membro(outra, "outro" + s, PapelEmpresa.DONO);
        produto = new Produto(); produto.setEmpresa(empresa); produto.setNome("Pizza"); produto.setPrecoBase(new BigDecimal("30.00")); produto.setSlug("pizza" + s);
        produtos.saveAndFlush(produto);
        base = "/api/empresas/" + empresa.getId() + "/mesas";
        publico = "/api/public/restaurantes/" + empresa.getSlug() + "/mesas";
    }

    @Test void fluxoCompletoDaMesa() throws Exception {
        mvc.perform(post(base).header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON).content("{\"quantidade\":3}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(3))).andExpect(jsonPath("$[1].situacao").value("LIVRE"));
        mvc.perform(post(base).header("Authorization", "Bearer " + atendente).contentType(MediaType.APPLICATION_JSON).content("{\"numero\":9}"))
            .andExpect(status().isForbidden());

        // Cliente sentou e chamou o garçom (sem pedido ainda); chamado repetido não gera novo aviso.
        mvc.perform(post(publico + "/2/chamar-garcom")).andExpect(status().isOk()).andExpect(jsonPath("$.situacao").value("CHAMANDO"));
        mvc.perform(post(publico + "/2/chamar-garcom")).andExpect(status().isOk());
        verify(messaging, times(1)).convertAndSend(org.mockito.ArgumentMatchers.endsWith("/mesas"),
            (Object) argThat((Object m) -> m instanceof Map<?, ?> mapa && "MESA_GARCOM".equals(mapa.get("tipo"))));
        mvc.perform(post(publico + "/99/chamar-garcom")).andExpect(status().isNotFound());
        mvc.perform(post(publico + "/2/pedir-conta").contentType(MediaType.APPLICATION_JSON).content("{\"formaPagamento\":\"PIX\"}"))
            .andExpect(status().isBadRequest());

        // Atendente atende o chamado.
        mvc.perform(post(base + "/2/atender-chamado").header("Authorization", "Bearer " + atendente)).andExpect(status().isOk())
            .andExpect(jsonPath("$.situacao").value("OCUPADA"));

        // Dois pedidos na mesa 2: um para pagar no local e outro já pago online.
        pedido(2, TipoPagamento.PAY_ON_DELIVERY, StatusPagamento.PENDENTE, "30.00", "Maria Privada");
        pedido(2, TipoPagamento.PIX, StatusPagamento.APROVADO, "20.00", "João Privado");

        String conta = mvc.perform(get(publico + "/2/conta")).andExpect(status().isOk())
            .andExpect(jsonPath("$.total").value(50.0)).andExpect(jsonPath("$.pago").value(20.0)).andExpect(jsonPath("$.aPagar").value(30.0))
            .andExpect(jsonPath("$.pedidos", hasSize(2))).andReturn().getResponse().getContentAsString();
        assertFalse(conta.contains("Privad"), "a conta pública não mostra nomes");
        assertFalse(conta.contains("85999990000"), "a conta pública não mostra telefone");

        mvc.perform(post(publico + "/2/pedir-conta").contentType(MediaType.APPLICATION_JSON).content("{\"formaPagamento\":\"bitcoin\"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(post(publico + "/2/pedir-conta").contentType(MediaType.APPLICATION_JSON).content("{\"formaPagamento\":\"cartao\",\"pessoas\":3}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.situacao").value("CONTA")).andExpect(jsonPath("$.formaPagamentoPedida").value("CARTAO"))
            .andExpect(jsonPath("$.dividirEm").value(3));
        verify(messaging).convertAndSend(org.mockito.ArgumentMatchers.endsWith("/mesas"),
            (Object) argThat((Object m) -> m instanceof Map<?, ?> mapa && "MESA_CONTA".equals(mapa.get("tipo")) && Integer.valueOf(3).equals(mapa.get("dividirEm"))));

        mvc.perform(get(base).header("Authorization", "Bearer " + atendente)).andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.numero == 2)].situacao").value("CONTA"))
            .andExpect(jsonPath("$[?(@.numero == 2)].pedidos[0].cliente").value("Maria Privada"));
        mvc.perform(get(base).header("Authorization", "Bearer " + entregador)).andExpect(status().isForbidden());
        mvc.perform(get(base).header("Authorization", "Bearer " + donoOutra)).andExpect(status().isForbidden());

        // Só dono/gerente fecha a conta; o pedido a pagar no local fica pago.
        mvc.perform(post(base + "/2/fechar-conta").header("Authorization", "Bearer " + atendente).contentType(MediaType.APPLICATION_JSON).content("{\"formaPagamento\":\"CARTAO\"}"))
            .andExpect(status().isForbidden());
        mvc.perform(post(base + "/2/fechar-conta").header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON).content("{\"formaPagamento\":\"CARTAO\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.situacao").value("LIVRE"));
        assertTrue(pedidos.findByEmpresaId(empresa.getId()).stream().allMatch(p -> p.getStatusPagamento() == StatusPagamento.APROVADO));
        mvc.perform(get(publico + "/2/conta")).andExpect(status().isOk()).andExpect(jsonPath("$.aberta").value(false)).andExpect(jsonPath("$.total").value(0));

        // Pedido novo depois do fechamento abre outra comanda, só com ele.
        Thread.sleep(5);
        pedido(2, TipoPagamento.PAY_ON_DELIVERY, StatusPagamento.PENDENTE, "12.00", "Ana");
        mvc.perform(get(publico + "/2/conta")).andExpect(status().isOk()).andExpect(jsonPath("$.aberta").value(true))
            .andExpect(jsonPath("$.total").value(12.0)).andExpect(jsonPath("$.pedidos", hasSize(1)));

        // Mesa com conta aberta não pode ser removida.
        mvc.perform(delete(base + "/2").header("Authorization", "Bearer " + dono)).andExpect(status().isBadRequest());
        mvc.perform(delete(base + "/3").header("Authorization", "Bearer " + dono)).andExpect(status().isOk());
        mvc.perform(post(publico + "/3/chamar-garcom")).andExpect(status().isNotFound());
    }

    @Test void mesaUsadaEmPedidoEntraNaListaEPedidoOnlinePendenteImpedeFechar() throws Exception {
        pedido(7, TipoPagamento.PAY_ON_DELIVERY, StatusPagamento.PENDENTE, "10.00", "Cliente");
        var pix = pedido(7, TipoPagamento.PIX, StatusPagamento.PENDENTE, "15.00", "Cliente");
        pix.setStatus(StatusPedido.AGUARDANDO_PAGAMENTO); pedidos.saveAndFlush(pix);
        mvc.perform(get(base).header("Authorization", "Bearer " + dono)).andExpect(status().isOk())
            .andExpect(jsonPath("$[?(@.numero == 7)].situacao").value("OCUPADA"))
            .andExpect(jsonPath("$[?(@.numero == 7)].total").value(10.0));
        mvc.perform(post(base + "/7/fechar-conta").header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isBadRequest());
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void totalDaComandaNaoPerdePedidoPorPrecisaoDoHorario() throws Exception {
        mvc.perform(post(base).header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON).content("{\"quantidade\":2}"))
            .andExpect(status().isOk());
        // Banco em microssegundos, entidade gerenciada ainda em nanossegundos.
        // Verifica arredondamento para baixo e para cima sem depender do relógio.
        for (int mesa = 1; mesa <= 2; mesa++) {
            Pedido p = pedido(mesa, TipoPagamento.PAY_ON_DELIVERY, StatusPagamento.PENDENTE, "40.00", "Ana");
            p.setData(LocalDateTime.now().minusMinutes(1).withNano(mesa == 1 ? 123456100 : 123456900));
            pedidos.saveAndFlush(p);
            mvc.perform(get(publico + "/" + mesa + "/conta"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(40.0))
                .andExpect(jsonPath("$.pedidos", hasSize(1)));
        }
    }

    @Test void transferePedidosEntreMesas() throws Exception {
        mvc.perform(post(base).header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON).content("{\"quantidade\":5}"))
            .andExpect(status().isOk());
        // Mesa 5 teve conta fechada há pouco; o pedido da mesa 1 é mais antigo que esse fechamento.
        var antigo = pedido(1, TipoPagamento.PAY_ON_DELIVERY, StatusPagamento.PENDENTE, "40.00", "Ana");
        var outro = pedido(1, TipoPagamento.PAY_ON_DELIVERY, StatusPagamento.PENDENTE, "8.00", "Ana");
        Thread.sleep(5);
        pedido(5, TipoPagamento.PAY_ON_DELIVERY, StatusPagamento.PENDENTE, "99.00", "Bruno");
        mvc.perform(post(base + "/5/fechar-conta").header("Authorization", "Bearer " + dono).contentType(MediaType.APPLICATION_JSON).content("{\"formaPagamento\":\"PIX\"}"))
            .andExpect(status().isOk());

        // Entregador não transfere; destino igual, inexistente ou pedido de outra mesa são recusados.
        mvc.perform(post(base + "/1/transferir").header("Authorization", "Bearer " + entregador).contentType(MediaType.APPLICATION_JSON).content("{\"destino\":5}"))
            .andExpect(status().isForbidden());
        mvc.perform(post(base + "/1/transferir").header("Authorization", "Bearer " + atendente).contentType(MediaType.APPLICATION_JSON).content("{\"destino\":1}"))
            .andExpect(status().isBadRequest());
        mvc.perform(post(base + "/1/transferir").header("Authorization", "Bearer " + atendente).contentType(MediaType.APPLICATION_JSON).content("{\"destino\":42}"))
            .andExpect(status().isNotFound());
        mvc.perform(post(base + "/1/transferir").header("Authorization", "Bearer " + atendente).contentType(MediaType.APPLICATION_JSON).content("{\"destino\":5,\"pedidoIds\":[999999]}"))
            .andExpect(status().isBadRequest());

        // Atendente passa um pedido: ele aparece na nova conta da mesa 5 (mesmo sendo anterior ao fechamento dela).
        mvc.perform(post(base + "/1/transferir").header("Authorization", "Bearer " + atendente).contentType(MediaType.APPLICATION_JSON)
                .content("{\"destino\":5,\"pedidoIds\":[" + antigo.getId() + "]}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.numero").value(5)).andExpect(jsonPath("$.total").value(40.0))
            .andExpect(jsonPath("$.pedidos", hasSize(1)));
        mvc.perform(get(publico + "/1/conta")).andExpect(jsonPath("$.total").value(8.0)).andExpect(jsonPath("$.aberta").value(true));

        // O restante vai junto e a mesa 1 fica livre.
        mvc.perform(post(base + "/1/transferir").header("Authorization", "Bearer " + atendente).contentType(MediaType.APPLICATION_JSON).content("{\"destino\":5}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(48.0)).andExpect(jsonPath("$.pedidos", hasSize(2)));
        mvc.perform(get(publico + "/1/conta")).andExpect(jsonPath("$.aberta").value(false)).andExpect(jsonPath("$.situacao").value("LIVRE"));
        assertEquals(5, pedidos.findById(outro.getId()).orElseThrow().getNumeroMesa());
    }

    Pedido pedido(int mesa, TipoPagamento tipo, StatusPagamento pagamento, String valor, String nome) {
        var p = new Pedido(); p.setEmpresa(empresa); p.setNomeCompleto(nome); p.setTelefone("85999990000");
        p.setTipoEntrega(TipoEntrega.RETIRADA); p.setNumeroMesa(mesa); p.setTipoPagamento(tipo); p.setStatusPagamento(pagamento);
        p.setStatus(StatusPedido.EM_PREPARO); p.setData(LocalDateTime.now());
        p.setTotal(new BigDecimal(valor)); p.setSubtotal(new BigDecimal(valor));
        p.setItens(new ArrayList<>(List.of(new ItemPedido(produto, produto.getNome(), 1, new BigDecimal(valor), null))));
        return pedidos.saveAndFlush(p);
    }
    Empresa empresa(String slug) {
        var e = new Empresa(); e.setNomeFantasia(slug); e.setCnpj(slug); e.setSlug(slug); e.setAceitaRetirada(true); e.setAceitaDelivery(true);
        return empresas.saveAndFlush(e);
    }
    String membro(Empresa e, String username, PapelEmpresa papel) {
        Usuario u = new Usuario(); u.setUsername(username); u.setPassword("x"); u.setEmail(username + "@test.local");
        u.setRoles(Set.of(papel == PapelEmpresa.DONO ? "ROLE_ADMIN" : "ROLE_FUNCIONARIO")); usuarios.save(u);
        UsuarioEmpresa v = new UsuarioEmpresa(); v.setUsuario(u); v.setEmpresa(e); v.setPapel(papel); v.setAtivo(true); vinculos.save(v);
        return jwt.generateToken(u.getId(), u.getUsername(), u.getRoles(), e.getId());
    }
}
