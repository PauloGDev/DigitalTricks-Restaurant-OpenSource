package com.ecommerce.digitaltricks.analytics;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import java.time.Instant;
@Component
public class AnalyticsRelatorioScheduler {
 private final AnalyticsRelatorioRepository repo;private final AnalyticsRelatorioService service;
 public AnalyticsRelatorioScheduler(AnalyticsRelatorioRepository repo,AnalyticsRelatorioService service){this.repo=repo;this.service=service;}
 @Scheduled(fixedDelayString="${analytics.relatorios.intervalo-ms:15000}",initialDelayString="${analytics.relatorios.intervalo-ms:15000}")
 public synchronized void executar(){for(Long id:repo.proximos(Instant.now(),org.springframework.data.domain.PageRequest.of(0,3)))service.processar(id);}
 @Scheduled(fixedDelay=300000,initialDelay=30000) public void liberarTravados(){service.liberarTravados();}
 @Scheduled(fixedDelay=3600000,initialDelay=60000) public void limpar(){service.limpar();}
}
