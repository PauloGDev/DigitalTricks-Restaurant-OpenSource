package com.ecommerce.digitaltricks.notificacao.service;

import com.ecommerce.digitaltricks.notificacao.model.InscricaoPush;
import com.ecommerce.digitaltricks.notificacao.repository.InscricaoPushRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.util.*;

@Service
public class PushPainelService {
    public static final Set<String> CATEGORIAS=Set.of("pedidos","pagamentos","mesas","atendimento","estoque");
    private final InscricaoPushRepository repo;
    private final WebPushTransport transporte;
    public PushPainelService(InscricaoPushRepository repo, WebPushTransport transporte) {
        this.repo=repo;this.transporte=transporte;
    }
    public Map<String,Object> config() { return Map.of("disponivel",transporte.disponivel(),"chavePublica",transporte.chavePublica()); }
    static String id(String endpoint) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(endpoint.getBytes(StandardCharsets.UTF_8))); }
        catch(Exception e) { throw new IllegalStateException(e); }
    }
    @Transactional
    public void salvar(Long usuario, Long empresa, String endpoint, Set<String> categorias) {
        if(!transporte.disponivel()) throw new IllegalArgumentException("Avisos com painel fechado ainda não estão disponíveis.");
        WebPushTransport.validarEndpoint(endpoint);
        if(categorias==null || !CATEGORIAS.containsAll(categorias)) throw new IllegalArgumentException("Categorias de aviso inválidas.");
        String id=id(endpoint);
        var p=repo.findById(id).orElseGet(InscricaoPush::new);
        if(p.id==null && repo.countByUsuarioId(usuario)>=20) throw new IllegalArgumentException("Limite de aparelhos atingido.");
        // O endpoint é uma capacidade secreta fornecida pelo próprio navegador, nunca retornada em listagens.
        String categoriasSalvas=","+String.join(",",new TreeSet<>(categorias))+",";
        if(!Objects.equals(p.usuarioId,usuario) || !Objects.equals(p.empresaId,empresa) || !Objects.equals(p.categorias,categoriasSalvas)) { p.pendenteEm=null;p.proximaTentativa=null;p.falhas=0; }
        p.id=id;p.usuarioId=usuario;p.empresaId=empresa;p.endpoint=endpoint;
        p.categorias=categoriasSalvas;
        p.expiraEm=Instant.now().plus(Duration.ofDays(30));repo.save(p);
    }
    public void remover(Long usuario, Long empresa, String endpoint) { repo.remover(id(endpoint),usuario,empresa); }
    public void agendar(Long usuario, Long empresa, String categoria) {
        // A fila usa TIMESTAMP(6): não deixar o arredondamento do banco colocar o aviso no futuro.
        if(transporte.disponivel() && CATEGORIAS.contains(categoria)) repo.agendar(usuario,empresa,"%,"+categoria+",%",agora());
    }
    @Scheduled(fixedDelayString="${push.intervalo-ms:15000}", initialDelay=60000, scheduler="pushScheduler")
    public void enviarPendentes() {
        if(!transporte.disponivel()) return;
        Instant agora=agora();repo.expirar(agora);
        for(var p:repo.pendentes(agora,PageRequest.of(0,25))) {
            if(!repo.autorizado(p.usuarioId,p.empresaId)) { repo.remover(p.id,p.usuarioId,p.empresaId);continue; }
            int status=0;
            try { status=transporte.enviar(p.endpoint); }
            catch(InterruptedException e) { Thread.currentThread().interrupt();return; }
            catch(Exception ignored) { /* Nunca registrar endpoint, chave ou conteúdo em logs. */ }
            if(status==404 || status==410) repo.remover(p.id,p.usuarioId,p.empresaId);
            else if(status>=200 && status<300) repo.concluir(p.id,p.pendenteEm);
            else if(p.falhas>=5) {
                repo.concluir(p.id,p.pendenteEm);
                org.slf4j.LoggerFactory.getLogger(getClass()).warn("Push não entregue após 6 tentativas (HTTP {}). Aviso preservado no sino.",status);
            } else repo.reagendar(p.id,p.pendenteEm,agora.plusSeconds(Math.min(900,30L<<p.falhas)),p.falhas+1);
        }
    }
    private static Instant agora() { return Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS); }
}
