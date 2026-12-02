package com.ecommerce.digitaltricks.bot.controller;

import com.ecommerce.digitaltricks.bot.service.WhatsAppConexaoService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Conexão do WhatsApp no painel da loja. As rotas ficam sob /api/empresas/{empresaId}, então o
 * {@code EmpresaAccessInterceptor} exige vínculo para ler e papel de gestão para alterar.
 */
@RestController
@RequestMapping("/api/empresas/{empresaId}/whatsapp")
public class WhatsAppConexaoController {
    private final WhatsAppConexaoService conexao;

    public WhatsAppConexaoController(WhatsAppConexaoService conexao) { this.conexao = conexao; }

    @GetMapping("/status")
    public Map<String, Object> status(@PathVariable Long empresaId) { return conexao.status(empresaId); }

    @PostMapping("/conectar")
    public Map<String, Object> conectar(@PathVariable Long empresaId, @RequestBody WhatsAppConexaoService.DadosConexao dados) {
        return conexao.conectar(empresaId, dados);
    }

    @PostMapping("/teste")
    public Map<String, Object> testar(@PathVariable Long empresaId, @RequestBody Map<String, String> corpo) {
        return conexao.testar(empresaId, corpo.get("telefone"));
    }

    @PostMapping("/desconectar")
    public Map<String, Object> desconectar(@PathVariable Long empresaId) { return conexao.desconectar(empresaId); }
}
