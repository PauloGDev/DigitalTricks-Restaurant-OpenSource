package com.ecommerce.digitaltricks.plano;

/** O recurso existe, mas não está no plano ativo da unidade. Vira HTTP 403 com {@code codigo=PLANO}. */
public class PlanoInsuficienteException extends RuntimeException {
    public final Recurso recurso;
    public PlanoInsuficienteException(Recurso recurso) {
        super(recurso.nome + " faz parte do plano " + recurso.minimo.nome + ". Veja os planos em Meu restaurante > Plano.");
        this.recurso = recurso;
    }
}
