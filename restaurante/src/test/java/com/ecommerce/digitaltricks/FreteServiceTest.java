package com.ecommerce.digitaltricks;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.customer.model.Endereco;
import com.ecommerce.digitaltricks.order.service.FreteService;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class FreteServiceTest {
 final FreteService frete=new FreteService();
 Empresa loja(){var e=new Empresa();e.setAceitaDelivery(true);e.setLatitude(0d);e.setLongitude(0d);e.setRaioEntregaKm(10d);e.setTaxaEntregaFixa(2d);e.setValorPorKm(1d);return e;}
 Endereco destino(double km){var e=new Endereco();e.setLatitude(Math.toDegrees(km/6371));e.setLongitude(0d);return e;}
 @Test void medeDistanciaDaLojaAoPedidoEMantemRaioMaximo(){var e=loja();var r=frete.calcularFrete(e,destino(5),50d);assertEquals(5,r.distanciaKm(),.001);assertEquals(7,r.frete().valor(),.001);assertFalse(frete.calcularFrete(e,destino(10.01),50d).disponivel());}
 @Test void minimoEUmPisoENaoUmaTaxaSomada(){var e=loja();e.setTaxaEntregaMinima(6d);assertEquals(6,frete.calcularFrete(e,destino(1),50d).frete().valor(),.001);assertEquals(10,frete.calcularFrete(e,destino(8),50d).frete().valor(),.001);}
 @Test void gratuidadeAteLimiteIgnoraPisoMasNaoRaio(){var e=loja();e.setFreteGratisAteKm(3d);e.setTaxaEntregaMinima(6d);assertEquals(0,frete.calcularFrete(e,destino(2.999),50d).frete().valor(),.001);assertEquals(6,frete.calcularFrete(e,destino(3.001),50d).frete().valor(),.001);e.setValorFreteGratis(10d);assertFalse(frete.calcularFrete(e,destino(11),50d).disponivel());}
 @Test void gratuidadePorCompraPreservada(){var e=loja();e.setTaxaEntregaMinima(9d);e.setValorFreteGratis(80d);assertEquals(0,frete.calcularFrete(e,destino(5),80d).frete().valor(),.001);assertEquals(9,frete.calcularFrete(e,destino(5),79.99).frete().valor(),.001);}
 @Test void gratisNaoDispensaPedidoMinimo(){var e=loja();e.setFreteGratisAteKm(3d);e.setPedidoMinimoDelivery(20d);assertThrows(org.springframework.web.server.ResponseStatusException.class,()->frete.calcularFrete(e,destino(1),19d));}
 @Test void rejeitaCoordenadasOuRegrasInvalidas(){var e=loja();e.setLatitude(Double.NaN);assertThrows(org.springframework.web.server.ResponseStatusException.class,()->frete.calcularFrete(e,destino(1),50d));e.setLatitude(0d);e.setTaxaEntregaMinima(-1d);assertThrows(IllegalArgumentException.class,()->frete.calcularFrete(e,destino(1),50d));e.setTaxaEntregaMinima(0d);e.setFreteGratisAteKm(11d);assertThrows(IllegalArgumentException.class,()->FreteService.validarRegras(e));}
}
