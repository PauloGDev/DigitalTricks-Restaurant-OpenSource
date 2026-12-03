package com.ecommerce.digitaltricks.analytics;
import org.springframework.data.jpa.repository.*;
import java.util.*;
import java.time.Instant;
public interface AnalyticsRelatorioRepository extends JpaRepository<AnalyticsRelatorio,Long>{
 List<AnalyticsRelatorio> findTop50ByEmpresaIdAndUsuarioIdOrderByCriadoEmDesc(Long empresa,Long usuario);
 long countByEmpresaIdAndUsuarioIdAndEstadoIn(Long empresa,Long usuario,Collection<String> estados);
 @Query("select r.id from AnalyticsRelatorio r where (r.estado='PENDENTE') or (r.estado='AGENDADO' and r.proximaExecucao<=:agora) order by r.criadoEm")
 List<Long> proximos(Instant agora,org.springframework.data.domain.Pageable pagina);
 @Modifying @Query("update AnalyticsRelatorio r set r.arquivo=null,r.estado='EXPIRADO' where r.estado='PRONTO' and r.expiraEm<:agora") int expirar(Instant agora);
 @Modifying @Query("update AnalyticsRelatorio r set r.estado='ERRO',r.erro=:erro,r.atualizadoEm=:agora where r.estado='PROCESSANDO' and r.atualizadoEm<:limite")
 int travados(Instant limite,String erro,Instant agora);
 @Modifying @Query("delete from AnalyticsRelatorio r where r.atualizadoEm<:limite and r.estado in ('EXPIRADO','ERRO','CANCELADO')") int limpar(Instant limite);
}
