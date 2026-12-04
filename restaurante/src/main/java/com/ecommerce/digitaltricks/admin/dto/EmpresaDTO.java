package com.ecommerce.digitaltricks.admin.dto;

import com.ecommerce.digitaltricks.admin.enums.StatusEmpresa;

public record EmpresaDTO(
        Long id,
        String nomeFantasia,
        String razaoSocial,
        String slug,
        String cnpj,
        String email,
        String telefone,
        StatusEmpresa status,
        Boolean mpContaConectada,

        String logoUrl,
        String categoriaPreview,
        String horariosFuncionamento,

        String cep,
        String logradouro,
        String numero,
        String bairro,
        String cidade,
        String complemento,
        String uf,

        Boolean aceitaRetirada,
        Boolean aceitaDelivery,

        Double raioEntregaKm,
        Double taxaEntregaFixa,
        Double valorPorKm,
        Double pedidoMinimoDelivery,
        Double valorFreteGratis,

        boolean abertoAgora,

        boolean aceitaDinheiro,
        boolean aceitaCreditoEntrega,
        boolean aceitaDebitoEntrega,
        Double taxaEntregaMinima, Double freteGratisAteKm, Double latitude, Double longitude,
        AparenciaDTO aparencia
) {
    public static EmpresaDTO de(com.ecommerce.digitaltricks.admin.model.Empresa empresa) {
        return new EmpresaDTO(
                empresa.getId(), empresa.getNomeFantasia(), empresa.getRazaoSocial(), empresa.getSlug(), empresa.getCnpj(),
                empresa.getEmail(), empresa.getTelefone(), empresa.getStatus(), empresa.getMpContaConectada(),
                empresa.getLogoUrl(), empresa.getCategoriaPreview(), empresa.getHorariosFuncionamento(),
                empresa.getCep(), empresa.getLogradouro(), empresa.getNumero(), empresa.getBairro(), empresa.getCidade(),
                empresa.getComplemento(), empresa.getUf(),
                empresa.getAceitaRetirada(), empresa.getAceitaDelivery(),
                empresa.getRaioEntregaKm(), empresa.getTaxaEntregaFixa(), empresa.getValorPorKm(),
                empresa.getPedidoMinimoDelivery(), empresa.getValorFreteGratis(),
                empresa.isAbertoAgora(),
                empresa.isAceitaDinheiro(), empresa.isAceitaCreditoEntrega(), empresa.isAceitaDebitoEntrega(),
                empresa.getTaxaEntregaMinima(), empresa.getFreteGratisAteKm(), empresa.getLatitude(), empresa.getLongitude(), AparenciaDTO.de(empresa));
    }
}
