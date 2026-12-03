import PropTypes from "prop-types";
import { Lock } from "lucide-react";
import { RECURSOS, nomePlano, abrirPlanos } from "../../../utils/planos.js";
import { Workspace } from "../DashboardUI";

/** Recurso fora do plano: explica o que é, qual plano libera e leva à troca. Os dados já salvos continuam guardados. */
export default function PlanoBloqueado({ recurso, compacto = false, isDark = true }) {
  const r = RECURSOS[recurso] || { minimo: "GESTAO", nome: "Este recurso" };
  const aviso = (
    <div className={compacto ? "dw-panel" : "dw-empty"} role="note">
      <Lock size={22} aria-hidden="true" />
      <h3 className="dw-panel-title">{r.nome} faz parte do plano {nomePlano(r.minimo)}</h3>
      <p className="dw-muted">Mude de plano para usar. Se você já usou antes, seus dados continuam guardados e voltam a aparecer quando o plano for liberado.</p>
      <button type="button" className="dw-button dw-button-primary" onClick={abrirPlanos}>Ver planos</button>
    </div>
  );
  return compacto ? aviso : <Workspace isDark={isDark}>{aviso}</Workspace>;
}
PlanoBloqueado.propTypes = { recurso: PropTypes.string.isRequired, compacto: PropTypes.bool, isDark: PropTypes.bool };
