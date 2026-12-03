package com.ecommerce.digitaltricks.plano;

import java.math.BigDecimal;

/** Planos da Geste (PLANOS.md). Preço por unidade; anual = 12 meses pelo preço de 10. */
public enum Plano {
    ESSENCIAL("Essencial", new BigDecimal("79.90"), new BigDecimal("799.00")),
    GESTAO("Gestão", new BigDecimal("199.90"), new BigDecimal("1999.00")),
    CRESCIMENTO("Crescimento", new BigDecimal("299.90"), new BigDecimal("2999.00"));

    public final String nome; public final BigDecimal mensal; public final BigDecimal anual;
    Plano(String nome, BigDecimal mensal, BigDecimal anual) { this.nome = nome; this.mensal = mensal; this.anual = anual; }
    public boolean inclui(Plano outro) { return ordinal() >= outro.ordinal(); }
}
