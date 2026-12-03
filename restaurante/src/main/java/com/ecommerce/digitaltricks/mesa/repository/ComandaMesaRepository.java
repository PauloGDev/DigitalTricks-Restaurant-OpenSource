package com.ecommerce.digitaltricks.mesa.repository;

import com.ecommerce.digitaltricks.mesa.model.ComandaMesa;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ComandaMesaRepository extends JpaRepository<ComandaMesa, Long> {
    Optional<ComandaMesa> findFirstByEmpresaIdAndNumeroMesaAndAbertaTrueOrderByAbertaEmDesc(Long empresaId, Integer numeroMesa);
    Optional<ComandaMesa> findFirstByEmpresaIdAndNumeroMesaAndAbertaFalseOrderByFechadaEmDesc(Long empresaId, Integer numeroMesa);
    List<ComandaMesa> findByEmpresaIdAndAbertaTrue(Long empresaId);
}
