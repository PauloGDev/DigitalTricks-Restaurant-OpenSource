package com.ecommerce.digitaltricks.plano;

import com.ecommerce.digitaltricks.admin.enums.PapelEmpresa;
import com.ecommerce.digitaltricks.admin.model.Empresa;
import com.ecommerce.digitaltricks.admin.repository.EmpresaRepository;
import com.ecommerce.digitaltricks.shared.exception.NotFoundException;
import com.ecommerce.digitaltricks.shared.security.EmpresaAccessService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.*;

/**
 * Plano ativo de cada unidade. Durante o teste de 14 dias vale o Crescimento. Downgrade nunca apaga dados:
 * só bloqueia o uso do que saiu do plano. A cobrança da assinatura ainda não está integrada; enquanto isso a
 * troca fica registrada como solicitação (ou é aplicada na hora, quando {@code planos.troca-imediata=true},
 * usado na demonstração e nos testes).
 */
@Service
public class PlanoService {
    public static final Duration TESTE = Duration.ofDays(14);
    private final EmpresaRepository empresas; private final EmpresaAccessService acesso; private final Clock clock;
    private final boolean trocaImediata;

    @org.springframework.beans.factory.annotation.Autowired
    public PlanoService(EmpresaRepository empresas, EmpresaAccessService acesso, @Value("${planos.troca-imediata:false}") boolean trocaImediata) {
        this(empresas, acesso, trocaImediata, Clock.systemUTC());
    }
    PlanoService(EmpresaRepository empresas, EmpresaAccessService acesso, boolean trocaImediata, Clock clock) {
        this.empresas = empresas; this.acesso = acesso; this.trocaImediata = trocaImediata; this.clock = clock;
    }

    public static Plano contratado(Empresa e) {
        try { return e.getPlano() == null ? Plano.ESSENCIAL : Plano.valueOf(e.getPlano()); } catch (IllegalArgumentException ex) { return Plano.ESSENCIAL; }
    }
    public static boolean emTeste(Empresa e, Instant agora) { return e.getTesteAte() != null && agora.isBefore(e.getTesteAte()); }
    public static Plano efetivo(Empresa e, Instant agora) { return emTeste(e, agora) ? Plano.CRESCIMENTO : contratado(e); }

    @Transactional(readOnly = true)
    public Plano efetivo(Long empresaId) { return efetivo(buscar(empresaId), clock.instant()); }
    public boolean permite(Long empresaId, Recurso recurso) { return efetivo(empresaId).inclui(recurso.minimo); }
    public void exigir(Long empresaId, Recurso recurso) { if (!permite(empresaId, recurso)) throw new PlanoInsuficienteException(recurso); }
    public static boolean permite(Empresa e, Recurso r, Instant agora) { return efetivo(e, agora).inclui(r.minimo); }

    private Empresa buscar(Long id) { return empresas.findById(id).orElseThrow(() -> new NotFoundException("Restaurante não encontrado")); }

    @Transactional(readOnly = true)
    public Map<String, Object> resumo(Long empresaId, String usuario) {
        acesso.exigirVinculo(usuario, empresaId);
        return resumo(buscar(empresaId));
    }

    public Map<String, Object> resumo(Empresa e) {
        Instant agora = clock.instant();
        Plano efetivo = efetivo(e, agora);
        Map<String, Boolean> recursos = new LinkedHashMap<>();
        for (Recurso r : Recurso.values()) recursos.put(r.name(), efetivo.inclui(r.minimo));
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("plano", contratado(e).name());
        m.put("planoEfetivo", efetivo.name());
        m.put("nomePlano", efetivo.nome);
        m.put("ciclo", e.getPlanoCiclo() == null ? "MENSAL" : e.getPlanoCiclo());
        m.put("emTeste", emTeste(e, agora));
        m.put("testeAte", e.getTesteAte());
        m.put("diasTeste", emTeste(e, agora) ? Math.max(1, (int) Math.ceil(Duration.between(agora, e.getTesteAte()).toHours() / 24.0)) : 0);
        m.put("planoSolicitado", e.getPlanoSolicitado());
        m.put("cicloSolicitado", e.getPlanoCicloSolicitado());
        m.put("solicitadoEm", e.getPlanoSolicitadoEm());
        m.put("cobrancaAtiva", false);
        m.put("trocaImediata", trocaImediata);
        m.put("recursos", recursos);
        return m;
    }

    /** Só o dono escolhe o plano. */
    @Transactional
    public Map<String, Object> escolher(Long empresaId, String usuario, String plano, String ciclo) {
        if (acesso.exigirVinculo(usuario, empresaId).getPapel() != PapelEmpresa.DONO) throw new com.ecommerce.digitaltricks.shared.exception.ForbiddenException("Só o dono do restaurante muda o plano.");
        Plano novo;
        try { novo = Plano.valueOf(String.valueOf(plano)); } catch (IllegalArgumentException ex) { throw new IllegalArgumentException("Plano inválido"); }
        String c = "ANUAL".equals(ciclo) ? "ANUAL" : "MENSAL";
        Empresa e = buscar(empresaId);
        if (trocaImediata) {
            e.setPlano(novo.name()); e.setPlanoCiclo(c); e.setTesteAte(null);
            e.setPlanoSolicitado(null); e.setPlanoCicloSolicitado(null); e.setPlanoSolicitadoEm(null);
        } else {
            e.setPlanoSolicitado(novo.name()); e.setPlanoCicloSolicitado(c); e.setPlanoSolicitadoEm(clock.instant());
        }
        return resumo(empresas.save(e));
    }

    @Transactional
    public Map<String, Object> cancelarSolicitacao(Long empresaId, String usuario) {
        if (acesso.exigirVinculo(usuario, empresaId).getPapel() != PapelEmpresa.DONO) throw new com.ecommerce.digitaltricks.shared.exception.ForbiddenException("Só o dono do restaurante muda o plano.");
        Empresa e = buscar(empresaId);
        e.setPlanoSolicitado(null); e.setPlanoCicloSolicitado(null); e.setPlanoSolicitadoEm(null);
        return resumo(empresas.save(e));
    }
}
