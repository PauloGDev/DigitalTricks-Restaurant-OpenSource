package com.ecommerce.digitaltricks.notificacao.repository;

import com.ecommerce.digitaltricks.notificacao.model.PreferenciaNotificacao;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PreferenciaNotificacaoRepository extends JpaRepository<PreferenciaNotificacao, Long> {
    Optional<PreferenciaNotificacao> findByEmpresaId(Long empresaId);
}
