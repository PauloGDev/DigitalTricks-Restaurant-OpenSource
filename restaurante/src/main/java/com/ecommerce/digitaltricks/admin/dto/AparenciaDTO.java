package com.ecommerce.digitaltricks.admin.dto;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.plano.*;
public record AparenciaDTO(String cor, String tema, String layout) {
 public static AparenciaDTO padrao(){return new AparenciaDTO("#7c5cff","CLARO","GRADE");}
 public static AparenciaDTO de(Empresa e){
  if(!PlanoService.permite(e,Recurso.TEMAS,java.time.Instant.now()))return padrao();
  return new AparenciaDTO(e.getVisualCor()==null?"#7c5cff":e.getVisualCor(),e.getVisualTema()==null?"CLARO":e.getVisualTema(),e.getVisualLayout()==null?"GRADE":e.getVisualLayout());
 }
 public void validar(){
  if(cor==null||!cor.matches("#[0-9a-fA-F]{6}"))throw new IllegalArgumentException("Escolha uma cor hexadecimal válida.");
  if(tema==null||!java.util.Set.of("CLARO","ESCURO","ACOLHEDOR").contains(tema))throw new IllegalArgumentException("Tema inválido.");
  if(layout==null||!java.util.Set.of("GRADE","LISTA","COMPACTO").contains(layout))throw new IllegalArgumentException("Layout inválido.");
 }
}
