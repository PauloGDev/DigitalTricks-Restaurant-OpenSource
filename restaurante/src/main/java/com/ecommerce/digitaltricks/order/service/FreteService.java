package com.ecommerce.digitaltricks.order.service;

import com.ecommerce.digitaltricks.order.dto.pedido.CalculoFreteResponseDTO;
import com.ecommerce.digitaltricks.order.dto.pedido.FreteDTO;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.customer.model.Endereco;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Service
public class FreteService {

    public CalculoFreteResponseDTO calcularFrete(Empresa empresa, Endereco endereco, Double subtotal) {
        if (empresa == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Empresa inválida.");
        }

        if (endereco == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Endereço inválido.");
        }

        if (!Boolean.TRUE.equals(empresa.getAceitaDelivery())) {
            return new CalculoFreteResponseDTO(
                    false,
                    "Este restaurante não realiza delivery.",
                    null,
                    null
            );
        }

        if (empresa.getPedidoMinimoDelivery() != null && (subtotal == null || subtotal < empresa.getPedidoMinimoDelivery()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pedido abaixo do mínimo para delivery");
        validarCoordenadasEmpresa(empresa);
        validarCoordenadasEndereco(endereco);
        validarRegras(empresa);
        if (subtotal != null && (!Double.isFinite(subtotal) || subtotal < 0))
            throw new IllegalArgumentException("Subtotal inválido para calcular a entrega.");

        double distanciaKm = calcularDistanciaKm(
                empresa.getLatitude(),
                empresa.getLongitude(),
                endereco.getLatitude(),
                endereco.getLongitude()
        );

        if (empresa.getRaioEntregaKm() != null && distanciaKm > empresa.getRaioEntregaKm()) {
            return new CalculoFreteResponseDTO(
                    false,
                    "Endereço fora da área de entrega.",
                    arredondar(distanciaKm),
                    null
            );
        }

        double valorFrete = calcularValorFrete(empresa, distanciaKm, subtotal);
        String prazo = estimarPrazo(distanciaKm);

        FreteDTO freteDTO = new FreteDTO(
                "Entrega padrão",
                arredondar(valorFrete),
                prazo
        );

        return new CalculoFreteResponseDTO(
                true,
                "Frete calculado com sucesso.",
                arredondar(distanciaKm),
                freteDTO
        );
    }

    public FreteDTO calcularFreteParaPedido(Empresa empresa, Endereco endereco, Double subtotal) {
        CalculoFreteResponseDTO response = calcularFrete(empresa, endereco, subtotal);

        if (!response.disponivel() || response.frete() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    response.mensagem() != null ? response.mensagem() : "Não foi possível calcular o frete.");
        }

        return response.frete();
    }

    private void validarCoordenadasEmpresa(Empresa empresa) {
        if (!coordenadasValidas(empresa.getLatitude(), empresa.getLongitude())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A empresa não possui latitude/longitude configuradas."
            );
        }
    }

    private void validarCoordenadasEndereco(Endereco endereco) {
        if (!coordenadasValidas(endereco.getLatitude(), endereco.getLongitude())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "O endereço não possui latitude/longitude configuradas."
            );
        }
    }

    private double calcularValorFrete(Empresa empresa, double distanciaKm, Double subtotal) {
        double taxaFixa = empresa.getTaxaEntregaFixa() != null ? empresa.getTaxaEntregaFixa() : 0.0;
        double valorPorKm = empresa.getValorPorKm() != null ? empresa.getValorPorKm() : 0.0;
        double subtotalSeguro = subtotal != null ? subtotal : 0.0;

        if (empresa.getValorFreteGratis() != null && subtotalSeguro >= empresa.getValorFreteGratis()) {
            return 0.0;
        }
        // A área máxima já foi verificada. Zero desliga a gratuidade por distância.
        if (empresa.getFreteGratisAteKm() != null && empresa.getFreteGratisAteKm() > 0 && distanciaKm <= empresa.getFreteGratisAteKm()) return 0.0;

        double valor = taxaFixa + (distanciaKm * valorPorKm);

        if (valor < 0) {
            valor = 0;
        }

        return Math.max(valor, empresa.getTaxaEntregaMinima() == null ? 0 : empresa.getTaxaEntregaMinima());
    }

    public static boolean coordenadasValidas(Double lat, Double lon) {
        return lat != null && lon != null && Double.isFinite(lat) && Double.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
    }

    public static void validarRegras(Empresa empresa) {
        Double[] valores = { empresa.getRaioEntregaKm(), empresa.getTaxaEntregaFixa(), empresa.getValorPorKm(), empresa.getPedidoMinimoDelivery(), empresa.getValorFreteGratis(), empresa.getTaxaEntregaMinima(), empresa.getFreteGratisAteKm() };
        for (Double valor : valores) if (valor != null && (!Double.isFinite(valor) || valor < 0)) throw new IllegalArgumentException("Valores de entrega devem ser números finitos maiores ou iguais a zero.");
        if (empresa.getRaioEntregaKm() != null && empresa.getFreteGratisAteKm() != null && empresa.getFreteGratisAteKm() > empresa.getRaioEntregaKm()) throw new IllegalArgumentException("A distância de frete grátis não pode ultrapassar o raio de entrega.");
    }

    private String estimarPrazo(double distanciaKm) {
        if (distanciaKm <= 3) {
            return "20-30 min";
        }
        if (distanciaKm <= 5) {
            return "30-40 min";
        }
        if (distanciaKm <= 8) {
            return "40-55 min";
        }
        return "50-70 min";
    }

    private double calcularDistanciaKm(double lat1, double lon1, double lat2, double lon2) {
        final int R = 6371;

        double latDistance = Math.toRadians(lat2 - lat1);
        double lonDistance = Math.toRadians(lon2 - lon1);

        double a = Math.sin(latDistance / 2) * Math.sin(latDistance / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(lonDistance / 2) * Math.sin(lonDistance / 2);

        a = Math.max(0, Math.min(1, a));
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return R * c;
    }

    private double arredondar(double valor) {
        return BigDecimal.valueOf(valor)
                .setScale(2, RoundingMode.HALF_UP)
                .doubleValue();
    }
}
