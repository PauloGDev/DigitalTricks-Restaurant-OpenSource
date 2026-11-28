package com.ecommerce.digitaltricks.order.service;
import com.ecommerce.digitaltricks.order.model.Pedido;
import com.ecommerce.digitaltricks.order.repository.PedidoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.*;
import java.time.LocalDate;
import java.nio.charset.StandardCharsets;
import java.io.*;
import java.util.*;
@Service
@Transactional(readOnly=true)
public class RelatorioService {
    private final PedidoRepository pedidos;
    public RelatorioService(PedidoRepository pedidos){this.pedidos=pedidos;}
    public List<Pedido> buscar(Long empresa,LocalDate inicio,LocalDate fim) {
        if(inicio==null||fim==null||fim.isBefore(inicio)||java.time.temporal.ChronoUnit.DAYS.between(inicio,fim)>366)throw new IllegalArgumentException("Selecione um período de até 366 dias");
        return pedidos.findByEmpresaIdAndDataBetweenOrderByDataAsc(empresa,inicio.atStartOfDay(),fim.plusDays(1).atStartOfDay().minusNanos(1));
    }
    public static String cell(Object v) {
        String s=String.valueOf(v==null?"":v);if(s.matches("^[=+@\\-\\t\\r].*"))s="'"+s;
        return "\""+s.replace("\"","\"\"")+"\"";
    }
    public byte[] csv(Long empresa,LocalDate inicio,LocalDate fim) {
        StringBuilder out=new StringBuilder("\uFEFFPedido;Data;Cliente;Status;Pagamento;Subtotal;Frete;Desconto;Total\r\n");
        for(var p:buscar(empresa,inicio,fim))out.append(String.join(";",List.of(cell(p.getId()),cell(p.getData()),cell(p.getNomeCompleto()),cell(p.getStatus()),cell(p.getStatusPagamento()),cell(p.getSubtotal()),cell(p.getValorFrete()),cell(p.getDescontoCupom()),cell(p.getTotal())))).append("\r\n");
        return out.toString().getBytes(StandardCharsets.UTF_8);
    }
    public byte[] pdf(Long empresa,LocalDate inicio,LocalDate fim) throws IOException {
        var list=buscar(empresa,inicio,fim);List<String> linhas=new ArrayList<>();
        linhas.add("Geste - Relatorio de pedidos");linhas.add("Restaurante "+empresa+" | "+inicio+" a "+fim);linhas.add("Inclui pedidos cancelados; total abaixo e valor dos pedidos, nao receita liquidada.");
        linhas.add("Pedidos: "+list.size()+" | Total: R$ "+list.stream().map(Pedido::getTotal).filter(Objects::nonNull).reduce(java.math.BigDecimal.ZERO,java.math.BigDecimal::add));linhas.add("");
        for(var p:list)linhas.add("#"+p.getId()+" | "+p.getData().toLocalDate()+" | "+p.getStatus()+" | "+p.getStatusPagamento()+" | R$ "+p.getTotal());
        try(var doc=new PDDocument();var out=new ByteArrayOutputStream()) {
            var font=new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            for(int offset=0;offset<linhas.size();offset+=45) {
                var page=new PDPage();doc.addPage(page);
                try(var stream=new PDPageContentStream(doc,page)) {
                    stream.beginText();stream.setFont(font,10);stream.setLeading(15);stream.newLineAtOffset(40,750);
                    for(int i=offset;i<Math.min(offset+45,linhas.size());i++){stream.showText(linhas.get(i));stream.newLine();}stream.endText();
                }
            }
            doc.save(out);return out.toByteArray();
        }
    }
}
