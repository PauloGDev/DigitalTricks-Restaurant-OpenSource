package com.ecommerce.digitaltricks.bootstrap;

import org.junit.jupiter.api.Test;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.regex.Pattern;
import static org.junit.jupiter.api.Assertions.*;

/** Todo produto criado pela demonstração precisa ter uma foto de exemplo. */
class FotosExemploTest {
    @Test void todoProdutoDaDemoTemFoto() throws Exception {
        String fonte = Files.readString(Path.of("src/main/java/com/ecommerce/digitaltricks/bootstrap/ProdutoInitializer.java"));
        var nomes = Pattern.compile("p\\.setNome\\(\"([^\"]+)\"\\)").matcher(fonte).results().map(m -> m.group(1)).toList();
        assertFalse(nomes.isEmpty());
        for (String nome : nomes) {
            String url = ProdutoInitializer.fotoExemplo(nome);
            assertNotNull(url, "produto da demo sem foto de exemplo: " + nome);
            assertTrue(url.startsWith("https://images.unsplash.com/photo-"), url);
        }
        assertNull(ProdutoInitializer.fotoExemplo("Produto cadastrado pelo restaurante"));
    }
}
