package com.ecommerce.digitaltricks.notificacao.service;

import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.admin.repository.UsuarioEmpresaRepository;
import com.ecommerce.digitaltricks.notificacao.model.AvisoPainel;
import com.ecommerce.digitaltricks.notificacao.repository.AvisoPainelRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * Sino do painel guardado no servidor: cada aviso vira uma linha por pessoa da equipe (menos
 * entregador), com o "lida" de cada uma. O aviso é gravado depois que a operação que o gerou foi
 * confirmada e antes do evento em tempo real, então o painel que recebe o evento já o encontra.
 */
@Service
public class AvisoPainelService {
    private static final Logger log = LoggerFactory.getLogger(AvisoPainelService.class);
    public static final int LIMITE = 100;
    static final Duration RETENCAO = Duration.ofDays(30);

    /**
     * @param acumular quando já existe aviso com a mesma chave, atualiza o texto, volta a "não lida" e
     *                 sobe para o topo (mensagens seguidas de uma mesma conversa viram um aviso só).
     */
    public record Aviso(String chave, String categoria, String titulo, String mensagem, String secao,
                        boolean alerta, boolean fixo, Long pedidoId, Long conversaId, Integer numeroMesa, boolean acumular) {}

    private final AvisoPainelRepository avisos;
    private final UsuarioEmpresaRepository vinculos;
    private final TransactionTemplate novaTransacao;
    private final PushPainelService push;

    public AvisoPainelService(AvisoPainelRepository avisos, UsuarioEmpresaRepository vinculos, PlatformTransactionManager tx, PushPainelService push) {
        this.push=push;
        this.avisos = avisos; this.vinculos = vinculos;
        this.novaTransacao = new TransactionTemplate(tx);
        this.novaTransacao.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /** Grava o aviso para a equipe da loja (depois do commit da transação atual, se houver). */
    public void registrar(Long empresaId, Aviso aviso) {
        if (empresaId == null || aviso == null) return;
        Runnable gravar = () -> {
            try { novaTransacao.executeWithoutResult(s -> gravar(empresaId, aviso)); }
            catch (Exception e) { log.warn("Falha ao guardar o aviso {} do painel: {}", aviso.chave(), e.getMessage()); }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCommit() { gravar.run(); }
            });
        } else gravar.run();
    }

    /** Grava o aviso só para uma pessoa da equipe (por exemplo, quem pediu um relatório). */
    public void registrarPara(Long empresaId, Long usuarioId, Aviso aviso) {
        if (empresaId == null || usuarioId == null || aviso == null) return;
        Runnable gravar = () -> {
            try { novaTransacao.executeWithoutResult(s -> gravarPara(empresaId, usuarioId, aviso, Instant.now())); }
            catch (Exception e) { log.warn("Falha ao guardar o aviso {} do painel: {}", aviso.chave(), e.getMessage()); }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCommit() { gravar.run(); }
            });
        } else gravar.run();
    }

    private void gravar(Long empresaId, Aviso a) {
        Instant agora = Instant.now();
        for (var v : vinculos.findByEmpresaIdAndAtivoTrue(empresaId)) {
            if (v.getPapel() == PapelEmpresa.ENTREGADOR || v.getUsuario() == null) continue;
            gravarPara(empresaId, v.getUsuario().getId(), a, agora);
        }
    }

    private void gravarPara(Long empresaId, Long usuarioId, Aviso a, Instant agora) {
        {
            Optional<AvisoPainel> existente = avisos.findByUsuarioIdAndEmpresaIdAndChave(usuarioId, empresaId, a.chave());
            if (existente.isPresent() && !a.acumular()) return;
            AvisoPainel n = existente.orElseGet(() -> new AvisoPainel(empresaId, usuarioId, a.chave()));
            n.setCategoria(a.categoria());
            n.setTitulo(corte(a.titulo(), 160));
            n.setMensagem(corte(a.mensagem(), 500));
            n.setSecao(a.secao());
            n.setAlerta(a.alerta());
            n.setFixo(a.fixo());
            n.setPedidoId(a.pedidoId());
            n.setConversaId(a.conversaId());
            n.setNumeroMesa(a.numeroMesa());
            n.setLida(false);
            n.setCriadoEm(agora);
            avisos.save(n);
            push.agendar(usuarioId, empresaId, a.categoria());
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listar(Long usuarioId, Long empresaId) {
        List<Map<String, Object>> lista = avisos.findByUsuarioIdAndEmpresaIdOrderByCriadoEmDescIdDesc(usuarioId, empresaId, PageRequest.of(0, LIMITE))
                .stream().map(AvisoPainelService::paraTela).toList();
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("avisos", lista);
        r.put("naoLidas", avisos.countByUsuarioIdAndEmpresaIdAndLidaFalse(usuarioId, empresaId));
        return r;
    }

    /** Sem chaves, marca todas. */
    @Transactional
    public void marcarLidas(Long usuarioId, Long empresaId, Collection<String> chaves) {
        if (chaves == null || chaves.isEmpty()) avisos.marcarTodasLidas(usuarioId, empresaId);
        else avisos.marcarLidas(usuarioId, empresaId, chaves.stream().filter(Objects::nonNull).limit(LIMITE).toList());
    }

    @Transactional
    public void limpar(Long usuarioId, Long empresaId) { avisos.limpar(usuarioId, empresaId); }

    /** Avisos com mais de 30 dias saem do histórico (todo dia às 4h). */
    @Scheduled(cron = "0 0 4 * * *")
    @Transactional
    public void apagarAntigos() {
        int n = avisos.apagarAntesDe(Instant.now().minus(RETENCAO));
        if (n > 0) log.info("{} avisos antigos do painel apagados", n);
    }

    static Map<String, Object> paraTela(AvisoPainel a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getChave());
        m.put("categoria", a.getCategoria());
        m.put("titulo", a.getTitulo());
        m.put("mensagem", a.getMensagem());
        m.put("secao", a.getSecao());
        m.put("alerta", a.isAlerta());
        m.put("fixo", a.isFixo());
        m.put("lida", a.isLida());
        m.put("recebidaEm", a.getCriadoEm());
        if (a.getPedidoId() != null) m.put("pedidoId", a.getPedidoId());
        if (a.getConversaId() != null) m.put("conversaId", a.getConversaId());
        if (a.getNumeroMesa() != null) m.put("numeroMesa", a.getNumeroMesa());
        return m;
    }

    private static String corte(String s, int max) { return s == null || s.length() <= max ? s : s.substring(0, max - 1) + "…"; }
}
