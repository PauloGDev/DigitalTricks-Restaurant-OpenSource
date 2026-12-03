import { RefreshCw } from "lucide-react";
import { PageHeading } from "../DashboardUI";
export default function AnalyticsHeader({ loading, erro, ultimaAtualizacao, onRefresh, empresaId }) {
  return <PageHeading title="Analytics" description="Entenda suas vendas e encontre oportunidades na operação."
    actions={<>{ultimaAtualizacao && !loading && !erro && <span className="dw-muted">Atualizado às {ultimaAtualizacao.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</span>}<button className="dw-button" onClick={onRefresh} disabled={loading || !empresaId}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Atualizar</button></>} />;
}
