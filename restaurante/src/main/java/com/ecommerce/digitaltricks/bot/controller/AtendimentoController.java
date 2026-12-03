package com.ecommerce.digitaltricks.bot.controller;

import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.bot.service.AtendimentoService;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Atendimento pelo WhatsApp no painel: dono, gerente e atendente; entregador não. */
@RestController
@RequestMapping("/api/empresas/{empresaId}/atendimento")
public class AtendimentoController {
    private final AtendimentoService atendimento;
    private final EmpresaAccessService access;

    public AtendimentoController(AtendimentoService atendimento, EmpresaAccessService access) {
        this.atendimento = atendimento;
        this.access = access;
    }

    private String exigirEquipe(Authentication auth, Long empresaId) {
        var vinculo = access.exigirVinculo(auth.getName(), empresaId);
        if (vinculo.getPapel() == PapelEmpresa.ENTREGADOR) throw new AccessDeniedException("Atendimento disponível para dono, gerente e atendente");
        return auth.getName();
    }

    @GetMapping("/conversas")
    public List<Map<String, Object>> conversas(@PathVariable Long empresaId, Authentication auth) {
        exigirEquipe(auth, empresaId);
        return atendimento.listar(empresaId);
    }

    @GetMapping("/conversas/{conversaId}")
    public Map<String, Object> abrir(@PathVariable Long empresaId, @PathVariable Long conversaId, Authentication auth) {
        exigirEquipe(auth, empresaId);
        return atendimento.abrir(empresaId, conversaId);
    }

    @PostMapping("/conversas/{conversaId}/responder")
    public Map<String, Object> responder(@PathVariable Long empresaId, @PathVariable Long conversaId,
                                         @RequestBody Map<String, String> corpo, Authentication auth) {
        return atendimento.responder(empresaId, conversaId, corpo.get("texto"), exigirEquipe(auth, empresaId));
    }

    @PostMapping(value = "/conversas/{conversaId}/arquivo", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> enviarArquivo(@PathVariable Long empresaId, @PathVariable Long conversaId,
                                             @RequestParam("arquivo") org.springframework.web.multipart.MultipartFile arquivo,
                                             @RequestParam(value = "legenda", required = false) String legenda, Authentication auth) throws java.io.IOException {
        String usuario = exigirEquipe(auth, empresaId);
        return atendimento.responderComArquivo(empresaId, conversaId, arquivo.getBytes(), arquivo.getContentType(), arquivo.getOriginalFilename(), legenda, usuario);
    }

    /** Foto, áudio ou documento de uma mensagem. Tipos fora da lista segura vão como download. */
    @GetMapping("/conversas/{conversaId}/mensagens/{mensagemId}/arquivo")
    public org.springframework.http.ResponseEntity<byte[]> arquivo(@PathVariable Long empresaId, @PathVariable Long conversaId,
                                                                   @PathVariable Long mensagemId, Authentication auth) {
        exigirEquipe(auth, empresaId);
        var midia = atendimento.arquivoDaMensagem(empresaId, conversaId, mensagemId);
        String tipo = midia.tipo() == null ? "" : midia.tipo().toLowerCase(java.util.Locale.ROOT).split(";")[0].trim();
        boolean seguro = tipo.matches("image/(jpeg|png|webp|gif)|audio/(ogg|mpeg|mp4|aac|amr)|video/(mp4|3gpp)|application/pdf");
        return org.springframework.http.ResponseEntity.ok()
                .contentType(seguro ? org.springframework.http.MediaType.parseMediaType(tipo) : org.springframework.http.MediaType.APPLICATION_OCTET_STREAM)
                .header("Cache-Control", "private, max-age=3600")
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Disposition", seguro ? "inline" : "attachment")
                .body(midia.bytes());
    }

    @PostMapping("/conversas/{conversaId}/assumir")
    public Map<String, Object> assumir(@PathVariable Long empresaId, @PathVariable Long conversaId, Authentication auth) {
        return atendimento.assumir(empresaId, conversaId, exigirEquipe(auth, empresaId));
    }

    @PostMapping("/conversas/{conversaId}/devolver-bot")
    public Map<String, Object> devolverAoBot(@PathVariable Long empresaId, @PathVariable Long conversaId, Authentication auth) {
        exigirEquipe(auth, empresaId);
        return atendimento.devolverAoBot(empresaId, conversaId);
    }
}
