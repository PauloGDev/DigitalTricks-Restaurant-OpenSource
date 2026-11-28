package com.ecommerce.digitaltricks.order.controller;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.order.enums.*;
import com.ecommerce.digitaltricks.order.service.PedidoStatusService;
import com.ecommerce.digitaltricks.admin.repository.*;
import com.ecommerce.digitaltricks.admin.enums.*;
import com.ecommerce.digitaltricks.admin.model.*;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
@RestController
@RequestMapping("/api/empresas/{empresaId}/operacao")
@Transactional
public class OperacaoController {
    private final PedidoRepository pedidos;private final UsuarioEmpresaRepository vinculos;private final EmpresaAccessService access;
    private final UsuarioRepository users;private final EmpresaRepository empresas;private final PasswordEncoder encoder;private final PedidoStatusService status;
    public OperacaoController(PedidoRepository pedidos,UsuarioEmpresaRepository vinculos,EmpresaAccessService access,UsuarioRepository users,EmpresaRepository empresas,PasswordEncoder encoder,PedidoStatusService status){this.pedidos=pedidos;this.vinculos=vinculos;this.access=access;this.users=users;this.empresas=empresas;this.encoder=encoder;this.status=status;}
    private Pedido pedido(Long empresaId,Long id) {var p=pedidos.buscarParaAtualizar(id).orElseThrow();if(!p.getEmpresa().getId().equals(empresaId))throw new org.springframework.security.access.AccessDeniedException("Pedido de outro restaurante");return p;}
    @GetMapping("/pedidos") public List<Map<String,Object>> listar(@PathVariable Long empresaId,Authentication auth) {
        var membro=access.exigirVinculo(auth.getName(),empresaId);
        return pedidos.findByEmpresaId(empresaId).stream().filter(p -> membro.getPapel()!=PapelEmpresa.ENTREGADOR || membro.getUsuario().getId().equals(p.getEntregadorUsuarioId())).sorted(Comparator.comparing(Pedido::getData).reversed()).limit(200).map(p -> {
            Map<String,Object> row=new LinkedHashMap<>();row.put("id",p.getId());row.put("status",p.getStatus());row.put("cliente",p.getNomeCompleto());row.put("total",p.getTotal());row.put("agendadoPara",p.getAgendadoPara());row.put("entregadorId",p.getEntregadorUsuarioId());row.put("tipoEntrega",p.getTipoEntrega());
            if(p.getEnderecoEntrega()!=null)row.put("endereco",p.getEnderecoEntrega().getLogradouro()+", "+p.getEnderecoEntrega().getNumero());return row;
        }).toList();
    }
    @GetMapping("/entregadores") public List<Map<String,Object>> entregadores(@PathVariable Long empresaId) {
        return vinculos.findByEmpresaIdAndAtivoTrue(empresaId).stream().filter(v -> v.getPapel()==PapelEmpresa.ENTREGADOR).map(v -> Map.<String,Object>of("id",v.getUsuario().getId(),"nome",v.getUsuario().getNome()==null?v.getUsuario().getUsername():v.getUsuario().getNome())).toList();
    }
    public record NovoEntregador(String nome,String username,String email,String senha) {}
    @PostMapping("/entregadores") public Map<String,Object> criar(@PathVariable Long empresaId,@RequestBody NovoEntregador req,Authentication auth) {
        if(access.exigirVinculo(auth.getName(),empresaId).getPapel()!=PapelEmpresa.DONO)throw new org.springframework.security.access.AccessDeniedException("Somente o dono pode criar equipe");
        if(req.nome()==null||req.nome().isBlank()||req.username()==null||req.username().isBlank()||req.email()==null||!req.email().contains("@")||req.senha()==null||req.senha().length()<8)throw new IllegalArgumentException("Preencha nome, usuário, email e senha de pelo menos 8 caracteres");
        if(users.existsByUsername(req.username())||users.existsByEmail(req.email()))throw new IllegalArgumentException("Usuário ou email já cadastrado; use o vínculo na tela Equipe");
        var u=new Usuario();u.setUsername(req.username());u.setNome(req.nome());u.setEmail(req.email());u.setPassword(encoder.encode(req.senha()));u.setRoles(Set.of("ROLE_FUNCIONARIO"));u.setStatus(StatusUsuario.ATIVO);users.save(u);
        var v=new UsuarioEmpresa();v.setEmpresa(empresas.findById(empresaId).orElseThrow());v.setUsuario(u);v.setPapel(PapelEmpresa.ENTREGADOR);v.setAtivo(true);vinculos.save(v);return Map.of("id",u.getId(),"nome",u.getNome());
    }
    // A atribuição de entregador fica apenas em PUT /api/pedidos/admin/{pedidoId}/entregador (PedidoAdminController).
    public record Localizacao(double latitude,double longitude) {}
    @PostMapping("/pedidos/{pedidoId}/localizacao") public void localizar(@PathVariable Long empresaId,@PathVariable Long pedidoId,@RequestBody Localizacao pos,Authentication auth) {
        var p=pedido(empresaId,pedidoId);var v=access.exigirVinculo(auth.getName(),empresaId);
        if(!v.getUsuario().getId().equals(p.getEntregadorUsuarioId()))throw new org.springframework.security.access.AccessDeniedException("Somente o entregador atribuído pode atualizar a posição");
        if(p.getStatus()!=StatusPedido.SAIU_PARA_ENTREGA)throw new IllegalArgumentException("Pedido não está em entrega");
        if(!Double.isFinite(pos.latitude())||!Double.isFinite(pos.longitude())||Math.abs(pos.latitude())>90||Math.abs(pos.longitude())>180)throw new IllegalArgumentException("Coordenadas inválidas");
        p.setEntregaLatitude(pos.latitude());p.setEntregaLongitude(pos.longitude());p.setLocalizacaoAtualizadaEm(java.time.Instant.now());pedidos.save(p);
    }
    @PostMapping("/pedidos/{pedidoId}/concluir-entrega") public void concluir(@PathVariable Long empresaId,@PathVariable Long pedidoId,Authentication auth) {
        var p=pedido(empresaId,pedidoId);var v=access.exigirVinculo(auth.getName(),empresaId);
        if(!v.getUsuario().getId().equals(p.getEntregadorUsuarioId()))throw new org.springframework.security.access.AccessDeniedException("Entregador inválido");
        if(p.getStatus()!=StatusPedido.SAIU_PARA_ENTREGA)throw new IllegalArgumentException("Pedido não saiu para entrega");status.alterarStatus(p,StatusPedido.ENTREGUE);
    }
}
