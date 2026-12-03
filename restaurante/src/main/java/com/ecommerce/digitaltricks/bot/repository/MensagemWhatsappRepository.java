package com.ecommerce.digitaltricks.bot.repository;

import com.ecommerce.digitaltricks.bot.model.MensagemWhatsapp;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MensagemWhatsappRepository extends JpaRepository<MensagemWhatsapp, Long> {
    /** Mais recentes primeiro (o serviço inverte para exibir em ordem). */
    List<MensagemWhatsapp> findByConversaIdOrderByCriadoEmDescIdDesc(Long conversaId, Pageable pagina);
    java.util.Optional<MensagemWhatsapp> findFirstByWamid(String wamid);
    java.util.Optional<MensagemWhatsapp> findByIdAndConversaId(Long id, Long conversaId);
}
