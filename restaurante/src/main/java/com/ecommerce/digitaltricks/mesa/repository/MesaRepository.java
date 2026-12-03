package com.ecommerce.digitaltricks.mesa.repository;

import com.ecommerce.digitaltricks.mesa.model.Mesa;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MesaRepository extends JpaRepository<Mesa, Long> {
    List<Mesa> findByEmpresaIdOrderByNumeroAsc(Long empresaId);
    Optional<Mesa> findByEmpresaIdAndNumero(Long empresaId, Integer numero);
}
