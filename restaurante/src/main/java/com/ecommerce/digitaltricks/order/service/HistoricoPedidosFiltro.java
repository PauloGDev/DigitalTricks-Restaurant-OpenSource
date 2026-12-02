package com.ecommerce.digitaltricks.order.service;

import com.ecommerce.digitaltricks.order.enums.StatusPedido;
import com.ecommerce.digitaltricks.order.enums.TipoEntrega;
import com.ecommerce.digitaltricks.order.model.Pedido;
import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.Predicate;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Locale;

/** Filtros aplicados antes da paginação e sempre limitados ao restaurante autorizado. */
public final class HistoricoPedidosFiltro {
    private HistoricoPedidosFiltro() {}

    public static Specification<Pedido> criar(Long empresaId, String busca, StatusPedido status,
                                               TipoEntrega modalidade, LocalDate inicio, LocalDate fim) {
        if (status != null && !PedidoWorkflow.FINAIS.contains(status))
            throw new IllegalArgumentException("Escolha uma situação de pedido finalizado ou cancelado.");
        if (inicio != null && fim != null && inicio.isAfter(fim))
            throw new IllegalArgumentException("A data inicial não pode ser posterior à data final.");
        String termo = busca == null ? "" : busca.trim();
        if (termo.length() > 100) throw new IllegalArgumentException("A busca deve ter no máximo 100 caracteres.");
        return (root, query, cb) -> {
            var filtros = new ArrayList<Predicate>();
            filtros.add(cb.equal(root.get("empresa").get("id"), empresaId));
            filtros.add(root.get("status").in(PedidoWorkflow.FINAIS));
            if (status != null) filtros.add(cb.equal(root.get("status"), status));
            if (inicio != null) filtros.add(cb.greaterThanOrEqualTo(root.get("data"), inicio.atStartOfDay()));
            if (fim != null) filtros.add(cb.lessThan(root.get("data"), fim.plusDays(1).atStartOfDay()));
            Predicate mesa = cb.or(cb.equal(root.get("tipoEntrega"), TipoEntrega.MESA), cb.greaterThan(root.get("numeroMesa"), 0));
            if (modalidade == TipoEntrega.MESA) filtros.add(mesa);
            else if (modalidade != null) {
                filtros.add(cb.equal(root.get("tipoEntrega"), modalidade));
                if (modalidade == TipoEntrega.RETIRADA)
                    filtros.add(cb.or(cb.isNull(root.get("numeroMesa")), cb.le(root.get("numeroMesa"), 0)));
            }
            if (!termo.isEmpty()) {
                String literal = termo.toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
                var alternativas = new ArrayList<Predicate>();
                alternativas.add(cb.like(cb.lower(root.get("nomeCompleto")), "%" + literal + "%", '\\'));
                String digitos = termo.replaceAll("\\D", "");
                if (digitos.length() >= 3) {
                    jakarta.persistence.criteria.Expression<String> telefone = root.get("telefone");
                    for (String separador : new String[]{" ", "(", ")", "-", "+", "."})
                        telefone = cb.function("replace", String.class, telefone, cb.literal(separador), cb.literal(""));
                    alternativas.add(cb.like(telefone, "%" + digitos + "%"));
                }
                String numero = termo.replaceFirst("^#", "");
                if (numero.matches("\\d{1,18}")) alternativas.add(cb.equal(root.get("id"), Long.parseLong(numero)));
                filtros.add(cb.or(alternativas.toArray(Predicate[]::new)));
            }
            return cb.and(filtros.toArray(Predicate[]::new));
        };
    }
}
