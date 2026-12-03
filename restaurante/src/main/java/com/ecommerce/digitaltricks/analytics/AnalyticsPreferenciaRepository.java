package com.ecommerce.digitaltricks.analytics;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface AnalyticsPreferenciaRepository extends JpaRepository<AnalyticsPreferencia,Long>{
 Optional<AnalyticsPreferencia> findByUsuarioIdAndEmpresaId(Long usuarioId,Long empresaId);
 @org.springframework.data.jpa.repository.Query("select p.id from AnalyticsPreferencia p where p.dados like '%\"agenda\"%'")
 java.util.List<Long> comAgenda();
 @org.springframework.data.jpa.repository.Modifying @org.springframework.data.jpa.repository.Query("update AnalyticsPreferencia p set p.alertasAvaliadosEm=:dia where p.id=:id and (p.alertasAvaliadosEm is null or p.alertasAvaliadosEm<:dia)")
 int marcarAvaliado(Long id,java.time.LocalDate dia);
}
