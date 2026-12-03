package com.ecommerce.digitaltricks.notificacao.repository;

import com.ecommerce.digitaltricks.notificacao.model.AvisoPainel;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface AvisoPainelRepository extends JpaRepository<AvisoPainel, Long> {
    List<AvisoPainel> findByUsuarioIdAndEmpresaIdOrderByCriadoEmDescIdDesc(Long usuarioId, Long empresaId, Pageable pagina);
    Optional<AvisoPainel> findByUsuarioIdAndEmpresaIdAndChave(Long usuarioId, Long empresaId, String chave);
    long countByUsuarioIdAndEmpresaIdAndLidaFalse(Long usuarioId, Long empresaId);

    @Modifying
    @Query("update AvisoPainel a set a.lida = true where a.usuarioId = :usuarioId and a.empresaId = :empresaId and a.lida = false")
    int marcarTodasLidas(@Param("usuarioId") Long usuarioId, @Param("empresaId") Long empresaId);

    @Modifying
    @Query("update AvisoPainel a set a.lida = true where a.usuarioId = :usuarioId and a.empresaId = :empresaId and a.chave in :chaves")
    int marcarLidas(@Param("usuarioId") Long usuarioId, @Param("empresaId") Long empresaId, @Param("chaves") Collection<String> chaves);

    @Modifying
    @Query("delete from AvisoPainel a where a.usuarioId = :usuarioId and a.empresaId = :empresaId")
    int limpar(@Param("usuarioId") Long usuarioId, @Param("empresaId") Long empresaId);

    @Modifying
    @Query("delete from AvisoPainel a where a.criadoEm < :limite")
    int apagarAntesDe(@Param("limite") Instant limite);
}
