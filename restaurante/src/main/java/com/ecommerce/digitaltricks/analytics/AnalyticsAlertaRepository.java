package com.ecommerce.digitaltricks.analytics;
import org.springframework.data.jpa.repository.*;
import java.time.Instant;
import java.util.List;
public interface AnalyticsAlertaRepository extends JpaRepository<AnalyticsAlerta,Long>{
 List<AnalyticsAlerta> findTop100ByEmpresaIdAndUsuarioIdOrderByCriadoEmDesc(Long empresa,Long usuario);
 boolean existsByUsuarioIdAndEmpresaIdAndTipoAndPeriodo(Long usuario,Long empresa,String tipo,String periodo);
 @Modifying @Query("delete from AnalyticsAlerta a where a.criadoEm<:limite") int limpar(Instant limite);
}
