package com.ecommerce.digitaltricks.notificacao.repository;

import com.ecommerce.digitaltricks.notificacao.model.InscricaoPush;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.List;

public interface InscricaoPushRepository extends JpaRepository<InscricaoPush,String> {
    @Query("select count(v)>0 from UsuarioEmpresa v where v.usuario.id=:usuario and v.empresa.id=:empresa and v.ativo=true and v.papel<>com.ecommerce.digitaltricks.admin.enums.PapelEmpresa.ENTREGADOR and v.usuario.status=com.ecommerce.digitaltricks.admin.enums.StatusUsuario.ATIVO")
    boolean autorizado(Long usuario, Long empresa);
    long countByUsuarioId(Long usuarioId);
    @Transactional @Modifying
    @Query("update InscricaoPush p set p.pendenteEm=:agora, p.proximaTentativa=:agora, p.falhas=0 where p.usuarioId=:usuario and p.empresaId=:empresa and p.expiraEm>:agora and p.categorias like :categoria")
    int agendar(Long usuario, Long empresa, String categoria, Instant agora);
    @Query("select p from InscricaoPush p where p.pendenteEm is not null and p.proximaTentativa<=:agora order by p.proximaTentativa")
    List<InscricaoPush> pendentes(Instant agora, Pageable pagina);
    @Transactional @Modifying
    @Query("update InscricaoPush p set p.pendenteEm=null, p.proximaTentativa=null, p.falhas=0 where p.id=:id and p.pendenteEm=:marca")
    int concluir(String id, Instant marca);
    @Transactional @Modifying
    @Query("update InscricaoPush p set p.proximaTentativa=:proxima, p.falhas=:falhas where p.id=:id and p.pendenteEm=:marca")
    int reagendar(String id, Instant marca, Instant proxima, int falhas);
    @Transactional @Modifying
    @Query("delete from InscricaoPush p where p.id=:id and p.usuarioId=:usuario and p.empresaId=:empresa")
    int remover(String id, Long usuario, Long empresa);
    @Transactional @Modifying
    @Query("delete from InscricaoPush p where p.expiraEm<:agora")
    int expirar(Instant agora);
}
