package com.ecommerce.digitaltricks.admin.controller;
import com.ecommerce.digitaltricks.admin.dto.*;
import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import com.ecommerce.digitaltricks.shared.exception.ForbiddenException;
import com.ecommerce.digitaltricks.plano.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
@RestController @RequestMapping("/api/empresas/{empresaId}/aparencia")
public class AparenciaController {
 private final EmpresaRepository empresas;private final EmpresaAccessService acesso;private final PlanoService planos;
 public AparenciaController(EmpresaRepository empresas,EmpresaAccessService acesso,PlanoService planos){this.empresas=empresas;this.acesso=acesso;this.planos=planos;}
 @PutMapping @Transactional public AparenciaDTO salvar(@PathVariable Long empresaId,@RequestBody AparenciaDTO dto,Authentication auth){
  var vinculo=acesso.exigirVinculo(auth.getName(),empresaId);
  if(vinculo.getPapel()!=PapelEmpresa.DONO)throw new ForbiddenException("Somente o dono pode alterar a identidade do restaurante.");
  planos.exigir(empresaId,Recurso.TEMAS);dto.validar();var e=vinculo.getEmpresa();e.setVisualCor(dto.cor().toLowerCase(java.util.Locale.ROOT));e.setVisualTema(dto.tema());e.setVisualLayout(dto.layout());empresas.save(e);return AparenciaDTO.de(e);
 }
}
