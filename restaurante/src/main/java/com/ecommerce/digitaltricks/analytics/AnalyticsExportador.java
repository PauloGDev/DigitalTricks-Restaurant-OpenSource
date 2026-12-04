package com.ecommerce.digitaltricks.analytics;
import java.util.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.zip.*;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;

/** Mesmo snapshot e definições do painel. Sem fórmulas provenientes de textos do cadastro. */
public final class AnalyticsExportador {
 public static final Set<String> TABELAS=Set.of("custosProdutos","pedidos","produtos","serie","modalidades","pagamentos","status","cupons","cancelamentos","pares","adicionais","clientes","estoque","mesas","filas","unidades","bairros");
 @SuppressWarnings("unchecked")
 public static byte[] exportar(Map<String,Object> snapshot,String tabela,String colunas,String formato)throws IOException{
   if(!TABELAS.contains(tabela))throw new IllegalArgumentException("Relatório desconhecido");
   Object fonte=snapshot.get(tabela);if("clientes".equals(tabela))fonte=((Map<String,Object>)fonte).get("lista");
   var rows=(List<Map<String,Object>>)fonte;
   List<String> permitidas=rows.isEmpty()?List.of():rows.getFirst().keySet().stream().filter(k->!(rows.getFirst().get(k) instanceof Map)).toList();
   List<String> cols=colunas.isBlank()?permitidas:Arrays.stream(colunas.split(",")).distinct().toList();
   if(cols.size()>30||(!rows.isEmpty()&&!permitidas.containsAll(cols)))throw new IllegalArgumentException("Coluna incompatível com o relatório");
   List<List<Object>> linhas=new ArrayList<>();
   linhas.add(List.of("Geste · Analytics",tabela));
   var meta=(Map<String,Object>)snapshot.get("meta");
   for(String k:List.of("geradoEm","demo","inicio","fimExclusivo","anteriorInicio","anteriorFimExclusivo","zona","virada","unidade"))linhas.add(List.of(k,String.valueOf(meta.get(k))));
   linhas.add(List.of("Filtros",String.valueOf(snapshot.get("filtros"))));
   linhas.add(List.of("Moeda","BRL · valores monetários em reais"));
   linhas.add(List.of("Base","Pedidos por criação, status atual; vendas apenas concluídos sem estorno; frete separado; estoque e mesas são atuais."));
   linhas.add(List.of("Linhas",rows.size()));linhas.add(new ArrayList<>(cols));
   for(var row:rows){List<Object> l=new ArrayList<>();for(String col:cols)l.add(row.get(col));linhas.add(l);}
   if(rows.isEmpty())linhas.add(List.of("Sem registros no recorte"));
   if("csv".equals(formato)){StringBuilder out=new StringBuilder("\uFEFF");for(var row:linhas){out.append(row.stream().map(AnalyticsExportador::csv).collect(java.util.stream.Collectors.joining(";"))).append("\r\n");}return out.toString().getBytes(StandardCharsets.UTF_8);}
   if("xlsx".equals(formato))return xlsx(linhas);
   return pdf(linhas);
 }
 static String csv(Object v){String s=v==null?"":v.toString();if(!(v instanceof Number)&&s.stripLeading().matches("(?s)^[=+@\\-].*"))s="'"+s;return "\""+s.replace("\"","\"\"")+"\"";}
 static String xml(Object v){return (v==null?"":v.toString()).replaceAll("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]","").replace("&","&amp;").replace("<","&lt;").replace(">","&gt;").replace("\"","&quot;");}
 static byte[] xlsx(List<List<Object>> rows)throws IOException{
   var out=new ByteArrayOutputStream();try(var zip=new ZipOutputStream(out,StandardCharsets.UTF_8)){
     entry(zip,"[Content_Types].xml","<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/></Types>");
     entry(zip,"_rels/.rels","<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>");
     entry(zip,"xl/workbook.xml","<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets><sheet name=\"Analytics\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>");
     entry(zip,"xl/_rels/workbook.xml.rels","<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/></Relationships>");
     var sheet=new StringBuilder("<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetData>");int n=0;
     for(var row:rows){sheet.append("<row r=\"").append(++n).append("\">");for(Object v:row){if(v instanceof Number)sheet.append("<c><v>").append(v).append("</v></c>");else sheet.append("<c t=\"inlineStr\"><is><t xml:space=\"preserve\">").append(xml(v)).append("</t></is></c>");}sheet.append("</row>");}sheet.append("</sheetData></worksheet>");entry(zip,"xl/worksheets/sheet1.xml",sheet.toString());
   }return out.toByteArray();
 }
 static void entry(ZipOutputStream zip,String path,String data)throws IOException{zip.putNextEntry(new ZipEntry(path));zip.write(("<?xml version=\"1.0\" encoding=\"UTF-8\"?>"+data).getBytes(StandardCharsets.UTF_8));zip.closeEntry();}
 static byte[] pdf(List<List<Object>> rows)throws IOException{
   List<String> lines=new ArrayList<>();for(var row:rows){String text=row.stream().map(v->v==null?"—":v.toString()).collect(java.util.stream.Collectors.joining(" | "));text=java.text.Normalizer.normalize(text,java.text.Normalizer.Form.NFD).replaceAll("\\p{M}","").replaceAll("[^\\x20-\\x7E]"," ");while(text.length()>145){lines.add(text.substring(0,145));text=text.substring(145);}lines.add(text);}
   try(var doc=new PDDocument();var out=new ByteArrayOutputStream()){
     var font=new PDType1Font(Standard14Fonts.FontName.COURIER);int pages=(lines.size()+44)/45;
     for(int start=0;start<lines.size();start+=45){var page=new PDPage(new PDRectangle(PDRectangle.A4.getHeight(),PDRectangle.A4.getWidth()));doc.addPage(page);try(var stream=new PDPageContentStream(doc,page)){stream.beginText();stream.setFont(font,8);stream.setLeading(11);stream.newLineAtOffset(30,560);stream.showText("Geste | Analytics | Pagina "+(start/45+1)+" de "+pages);stream.newLine();stream.newLine();for(int i=start;i<Math.min(start+45,lines.size());i++){stream.showText(lines.get(i));stream.newLine();}stream.endText();}}doc.save(out);return out.toByteArray();
   }
 }
}
