package com.ecommerce.digitaltricks.bot.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.SyncTaskExecutor;
import org.springframework.core.task.TaskExecutor;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * Filas do WhatsApp, para nada esperar a Meta dentro de uma requisição:
 * <ul>
 *   <li>{@code filaWebhookWhatsapp}: mensagens recebidas, uma por vez (mantém a ordem da conversa);</li>
 *   <li>{@code filaAvisosWhatsapp}: avisos de pedido aos clientes.</li>
 * </ul>
 * Com {@code whatsapp.processamento-assincrono=false} (testes) tudo roda na hora, na mesma thread.
 */
@Configuration
public class WhatsAppFilaConfig {

    @Bean
    public TaskExecutor filaWebhookWhatsapp(@Value("${whatsapp.processamento-assincrono:true}") boolean assincrono) {
        return assincrono ? fila("whatsapp-webhook-", 1) : new SyncTaskExecutor();
    }

    @Bean
    public TaskExecutor filaAvisosWhatsapp(@Value("${whatsapp.processamento-assincrono:true}") boolean assincrono) {
        return assincrono ? fila("whatsapp-avisos-", 2) : new SyncTaskExecutor();
    }

    private static ThreadPoolTaskExecutor fila(String prefixo, int threads) {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setThreadNamePrefix(prefixo);
        executor.setCorePoolSize(threads);
        executor.setMaxPoolSize(threads);
        executor.setQueueCapacity(2000);
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(20);
        executor.initialize();
        return executor;
    }
}
