import { useState } from "react";
import PropTypes from "prop-types";
import { Check, Sparkles } from "lucide-react";
import { apiFetch } from "../../../context/http.js";
import { API_BASE_URL } from "../../../config/apiConfig.js";
import { useAuth } from "../../../context/AuthContext";
import { PLANOS, brl, equivalenteMensal, economiaAnual, nomePlano, recursosPerdidos, tipoDeMudanca } from "../../../utils/planos.js";
import usePlano, { EVENTO_PLANO } from "../../../hooks/usePlano.js";

const data = v => v ? new Date(v).toLocaleDateString("pt-BR") : "—";

/** Plano da unidade: situação atual, teste, comparação e troca (só o dono). */
export default function PlanoAssinatura({ empresaId }) {
  const plano = usePlano(empresaId);
  const { user } = useAuth();
  const dono = user?.papel === "DONO";
  const [ciclo, setCiclo] = useState("MENSAL");
  const [escolha, setEscolha] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState("");

  if (!plano) return <div role="status" className="dw-panel">Carregando o plano…</div>;
  const atual = plano.plano;
  const tipo = escolha ? tipoDeMudanca(plano.emTeste ? "ESSENCIAL" : atual, escolha) : null;
  const perdidos = escolha ? recursosPerdidos(plano.planoEfetivo, escolha) : [];

  async function confirmar() {
    setSalvando(true); setAviso("");
    try {
      const res = await apiFetch(`${API_BASE_URL}/empresas/${empresaId}/plano`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` }, body: JSON.stringify({ plano: escolha, ciclo }) });
      const corpo = await res.json();
      if (!res.ok) throw Error(corpo.message || "Não foi possível mudar o plano.");
      window.dispatchEvent(new CustomEvent(EVENTO_PLANO, { detail: corpo }));
      setAviso(corpo.planoSolicitado ? `Escolha registrada: ${nomePlano(corpo.planoSolicitado)} (${corpo.cicloSolicitado === "ANUAL" ? "anual" : "mensal"}). A cobrança da assinatura ainda está sendo ativada; a equipe Geste confirma a mudança com você.` : `Plano ${nomePlano(corpo.planoEfetivo)} ativo nesta unidade.`);
      setEscolha(null);
    } catch (e) { setAviso(e.message); } finally { setSalvando(false); }
  }

  async function desistir() {
    const res = await apiFetch(`${API_BASE_URL}/empresas/${empresaId}/plano/solicitacao`, { method: "DELETE", headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
    if (res.ok) { window.dispatchEvent(new CustomEvent(EVENTO_PLANO, { detail: await res.json() })); setAviso("Solicitação cancelada."); }
  }

  return (
    <div className="space-y-4">
      <section className="dw-panel" aria-labelledby="plano-atual">
        <h3 id="plano-atual" className="dw-panel-title">Plano desta unidade</h3>
        {plano.emTeste ? (
          <p><strong>Teste grátis do Crescimento</strong> · {plano.diasTeste} {plano.diasTeste === 1 ? "dia restante" : "dias restantes"} (até {data(plano.testeAte)}). Depois do teste, a unidade segue no plano {nomePlano(atual)}{plano.planoSolicitado ? "" : " — escolha abaixo o plano para continuar"}.</p>
        ) : (
          <p><strong>{nomePlano(plano.planoEfetivo)}</strong> · {plano.ciclo === "ANUAL" ? "anual" : "mensal"}</p>
        )}
        {plano.planoSolicitado && <p className="dw-muted mt-2">Mudança solicitada em {data(plano.solicitadoEm)}: {nomePlano(plano.planoSolicitado)} ({plano.cicloSolicitado === "ANUAL" ? "anual" : "mensal"}). Aguardando confirmação da cobrança. {dono && <button type="button" className="a360-link" onClick={desistir}>Cancelar solicitação</button>}</p>}
        <p className="dw-muted mt-2">Preço por unidade. Cada restaurante tem sua assinatura; o mesmo login acessa todas as unidades autorizadas. A Geste não cobra comissão: o dinheiro dos pedidos cai direto na conta Mercado Pago da loja.</p>
      </section>

      <div className="dw-tabs" role="group" aria-label="Ciclo de cobrança">
        <button type="button" aria-pressed={ciclo === "MENSAL"} aria-current={ciclo === "MENSAL" ? "page" : undefined} onClick={() => setCiclo("MENSAL")}>Mensal</button>
        <button type="button" aria-pressed={ciclo === "ANUAL"} aria-current={ciclo === "ANUAL" ? "page" : undefined} onClick={() => setCiclo("ANUAL")}>Anual · 12 pelo preço de 10</button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {PLANOS.map(p => {
          const ativo = !plano.emTeste && plano.planoEfetivo === p.id;
          return (
            <article key={p.id} className="dw-panel flex flex-col gap-3" aria-label={`Plano ${p.nome}`} style={p.recomendado ? { borderColor: "var(--dw-brand)" } : undefined}>
              <div className="flex items-center justify-between gap-2">
                <h4 className="dw-panel-title">{p.nome}</h4>
                {p.recomendado && <span className="dw-tag"><Sparkles size={14} aria-hidden="true" />Recomendado</span>}
                {ativo && <span className="dw-tag">Plano atual</span>}
              </div>
              <p className="dw-muted">{p.promessa}</p>
              <p><strong className="text-2xl">{brl(ciclo === "ANUAL" ? p.anual : p.mensal)}</strong> <span className="dw-muted">/{ciclo === "ANUAL" ? "ano" : "mês"} por unidade</span></p>
              {ciclo === "ANUAL" && <p className="dw-muted">Equivale a {brl(equivalenteMensal(p))}/mês · economia de {brl(economiaAnual(p))}</p>}
              <ul className="space-y-1.5 text-sm">{p.destaques.map(d => <li key={d} className="flex gap-2"><Check size={16} aria-hidden="true" className="shrink-0 mt-0.5" />{d}</li>)}</ul>
              {dono ? (
                <button type="button" className={`dw-button mt-auto ${p.recomendado ? "dw-button-primary" : ""}`} disabled={ativo && plano.ciclo === ciclo} onClick={() => setEscolha(p.id)}>
                  {ativo && plano.ciclo === ciclo ? "Plano atual" : `Escolher ${p.nome}`}
                </button>
              ) : <p className="dw-muted mt-auto">Só o dono do restaurante muda o plano.</p>}
            </article>
          );
        })}
      </div>

      {escolha && (
        <section className="dw-panel" aria-live="polite" aria-labelledby="confirmar-plano">
          <h3 id="confirmar-plano" className="dw-panel-title">Confirmar {nomePlano(escolha)} · {ciclo === "ANUAL" ? "anual" : "mensal"}</h3>
          {perdidos.length > 0 && <p>{plano.trocaImediata ? "Ao confirmar (modo demonstração)" : plano.emTeste ? "Ao fim do teste" : "Na próxima renovação"} deixam de funcionar: {perdidos.join("; ")}. Nada é apagado: fichas, pontos e histórico continuam guardados.</p>}
          {tipo === "upgrade" && <p>Os recursos novos são liberados assim que a mudança for confirmada. A diferença do período é cobrada proporcionalmente.</p>}
          {!plano.trocaImediata && <p className="dw-muted mt-2">A cobrança automática da assinatura ainda está sendo ativada. Sua escolha fica registrada e a equipe Geste confirma com você antes de qualquer cobrança.</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="dw-button dw-button-primary" disabled={salvando} onClick={confirmar}>{salvando ? "Enviando…" : "Confirmar"}</button>
            <button type="button" className="dw-button" onClick={() => setEscolha(null)}>Voltar</button>
          </div>
        </section>
      )}
      {aviso && <p role="status" className="dw-panel">{aviso}</p>}
      <p className="dw-muted text-sm">WhatsApp (Gestão e Crescimento) inclui um número da loja; tarifas da Meta e do provedor são cobradas à parte. Implantação assistida opcional: R$ 299,90 por unidade.</p>
    </div>
  );
}
PlanoAssinatura.propTypes = { empresaId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };
