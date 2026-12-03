import { useId, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Check, ChevronDown, Gift, InfinityIcon, MessageCircle, Minus, Percent, Store, Wrench } from "lucide-react";
import MobileDetails from "./MobileDetails";

/* Fonte: PLANOS.md (definição do dono). Valores em texto para não ter arredondamento. */
const PLANOS = [
  {
    id: "essencial",
    nome: "Essencial",
    promessa: "Organize seus pedidos e venda pelo seu próprio cardápio.",
    perfil: "Para delivery, retirada e balcão",
    mensal: "R$ 79,90",
    anual: "R$ 799,00",
    anualPorMes: "R$ 66,58",
    economia: "R$ 159,80",
    base: null,
    destaques: [
      "Cardápio com fotos, variações e adicionais",
      "Delivery, retirada, balcão e pedidos agendados",
      "Pix, cartão online e pagamento na entrega",
      "Painel de pedidos em tempo real e tela da cozinha",
      "Frete por distância e entregadores",
      "Cupons, estoque básico e Analytics básico",
    ],
  },
  {
    id: "gestao",
    nome: "Gestão",
    recomendado: true,
    promessa: "Integre pedidos, salão, WhatsApp, estoque e custos em uma operação.",
    perfil: "Para quem quer atendimento, salão, cozinha e custos juntos",
    mensal: "R$ 199,90",
    anual: "R$ 1.999,00",
    anualPorMes: "R$ 166,58",
    economia: "R$ 399,80",
    base: "Essencial",
    destaques: [
      "Mesas, comandas e QR Code por mesa",
      "Chamar garçom, pedir e dividir a conta",
      "WhatsApp integrado: bot com botões e central de atendimento",
      "Insumos, fichas técnicas, compras e perdas",
      "Custos e margens dos produtos",
      "Localização do entregador em tempo real",
      "Analytics de vendas, cardápio e operação",
    ],
  },
  {
    id: "crescimento",
    nome: "Crescimento",
    promessa: "Use fidelidade e dados para melhorar a recorrência e as decisões.",
    perfil: "Para quem quer fidelizar e decidir com dados",
    mensal: "R$ 299,90",
    anual: "R$ 2.999,00",
    anualPorMes: "R$ 249,92",
    economia: "R$ 599,80",
    base: "Gestão",
    destaques: [
      "Fidelidade com pontos, níveis e recompensas",
      "Analytics avançado de clientes e marketing",
      "Previsões e sugestões de compra e produção",
      "Alertas gerenciais por contexto",
      "Visões salvas e relatórios agendados",
      "Comparação entre unidades com Crescimento",
    ],
  },
];

/* Matriz da seção 5 do PLANOS.md: [Essencial, Gestão, Crescimento]. */
const MATRIZ = [
  ["Cardápio, produtos, fotos e adicionais", true, true, true],
  ["Link e QR Code geral do cardápio", true, true, true],
  ["Delivery, retirada e balcão", true, true, true],
  ["Pedidos agendados", true, true, true],
  ["Pix, cartão online e pagamento na entrega", true, true, true],
  ["Painel de pedidos e tela da cozinha", true, true, true],
  ["Frete e atribuição de entregadores", true, true, true],
  ["Conta e acompanhamento do cliente", true, true, true],
  ["Cupons", true, true, true],
  ["Estoque básico", true, true, true],
  ["Notificações operacionais e push", true, true, true],
  ["Exportação simples de pedidos", true, true, true],
  ["Analytics básico", true, true, true],
  ["Temas, cores e layouts", false, true, true],
  ["Mesas, comandas e QR Code por mesa", false, true, true],
  ["Divisão de conta e transferência entre mesas", false, true, true],
  ["Localização do entregador em tempo real", false, true, true],
  ["WhatsApp integrado", false, true, true],
  ["Insumos, fichas técnicas, compras e perdas", false, true, true],
  ["Custos e margens", false, true, true],
  ["Analytics de vendas, cardápio e operação", false, true, true],
  ["Fidelidade com pontos, níveis e recompensas", false, false, true],
  ["Analytics avançado de clientes e marketing", false, false, true],
  ["Previsões e sugestões de compra", false, false, true],
  ["Alertas gerenciais por contexto", false, false, true],
  ["Visões salvas e relatórios agendados", false, false, true],
  ["Comparação entre unidades", false, false, true],
];

/* Limites por unidade (seção 6 do PLANOS.md). null = não disponível no plano. */
const LIMITES = [
  ["Pedidos, produtos, clientes e usuários", "Ilimitados", "Ilimitados", "Ilimitados"],
  ["Mesas", null, "Ilimitadas", "Ilimitadas"],
  ["Números de WhatsApp", null, "1", "1"],
  ["Relatórios agendados ativos", null, null, "Até 10"],
  ["Armazenamento de fotos e logotipo", "5 GB", "20 GB", "50 GB"],
];

const CONDICOES = [
  {
    Icon: Gift,
    titulo: "14 dias grátis do Crescimento",
    texto: "Teste o plano mais completo em uma unidade, sem cartão.",
  },
  {
    Icon: Store,
    titulo: "Preço por unidade",
    texto: "Cada unidade tem sua assinatura e pode ter um plano diferente. Um mesmo login acessa várias unidades.",
  },
  {
    Icon: Percent,
    titulo: "0% de comissão sobre os pedidos",
    texto: "O dinheiro cai direto na conta Mercado Pago da loja. As tarifas do Mercado Pago seguem o contrato da loja.",
  },
  {
    Icon: MessageCircle,
    titulo: "WhatsApp no Gestão e no Crescimento",
    texto: "WhatsApp integrado com um número da sua loja. Eventuais tarifas de mensagens e do provedor são cobradas separadamente.",
  },
  {
    Icon: InfinityIcon,
    titulo: "Sem limite de volume",
    texto: "Pedidos, produtos, clientes e usuários ilimitados em todos os planos. Vender mais não obriga a mudar de plano.",
  },
  {
    Icon: Wrench,
    titulo: "Implantação assistida opcional",
    texto: "R$ 299,90 uma vez por unidade. Se preferir configurar sozinho, não paga nada.",
  },
];

const Incluido = ({ valor, destaque = false }) =>
  valor ? (
    <>
      <Check className={`mx-auto h-4 w-4 ${destaque ? "text-brand-700" : "text-green-600"}`} aria-hidden="true" />
      <span className="sr-only">Incluído</span>
    </>
  ) : (
    <>
      <Minus className="mx-auto h-4 w-4 text-zinc-300" aria-hidden="true" />
      <span className="sr-only">Não incluído</span>
    </>
  );

Incluido.propTypes = { valor: PropTypes.bool.isRequired, destaque: PropTypes.bool };

const Limite = ({ valor }) =>
  valor ? (
    <span className="font-semibold text-ink">{valor}</span>
  ) : (
    <>
      <Minus className="mx-auto h-4 w-4 text-zinc-300" aria-hidden="true" />
      <span className="sr-only">Não disponível</span>
    </>
  );

Limite.propTypes = { valor: PropTypes.string };

const CartaoPlano = ({ plano, anual }) => {
  const destaque = Boolean(plano.recomendado);
  return (
    <div
      className={[
        "relative flex flex-col rounded-2xl border p-5 transition-all duration-300 sm:rounded-[32px] sm:p-7",
        destaque
          ? "border-white/10 bg-ink text-white shadow-[0_20px_60px_rgba(0,0,0,0.20)] lg:-mt-3 lg:mb-3"
          : "border-zinc-200 bg-white text-ink",
      ].join(" ")}
    >
      <div className="flex min-h-7 flex-wrap items-center gap-2">
        {destaque && (
          <span className="inline-flex rounded-full border border-brand-600/20 bg-brand-600/15 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-brand-300">
            Recomendado
          </span>
        )}
        <span className={`text-xs font-semibold ${destaque ? "text-white/55" : "text-zinc-500"}`}>{plano.perfil}</span>
      </div>

      <h3 className="mt-3 text-2xl font-extrabold">{plano.nome}</h3>
      <p className={`mt-2 text-sm leading-6 ${destaque ? "text-white/70" : "text-zinc-600"}`}>{plano.promessa}</p>

      <div className="mt-6">
        <div className="flex flex-wrap items-end gap-x-1.5">
          <span className="text-3xl font-extrabold sm:text-4xl">{anual ? plano.anual : plano.mensal}</span>
          <span className={`pb-1 text-sm ${destaque ? "text-white/60" : "text-zinc-500"}`}>
            {anual ? "/ano por unidade" : "/mês por unidade"}
          </span>
        </div>
        {anual ? (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className={destaque ? "text-white/65" : "text-zinc-500"}>Equivale a {plano.anualPorMes}/mês</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${destaque ? "bg-green-400/15 text-green-300" : "bg-green-50 text-green-700"}`}>
              Economia de {plano.economia}
            </span>
          </div>
        ) : (
          <p className={`mt-2 text-sm ${destaque ? "text-white/65" : "text-zinc-500"}`}>
            No anual: {plano.anual} por ano
          </p>
        )}
      </div>

      <div className="mt-4 flex-1 sm:mt-6">
        <MobileDetails label="Ver o que está incluído">
          {plano.base && (
            <p className={`mb-3 text-sm font-bold ${destaque ? "text-white" : "text-ink"}`}>Tudo do {plano.base}, mais:</p>
          )}
          <ul className="grid gap-2 sm:gap-3">
            {plano.destaques.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${destaque ? "bg-white/10" : "bg-zinc-100"}`}>
                  <Check className={`h-3.5 w-3.5 ${destaque ? "text-brand-300" : "text-brand-600"}`} aria-hidden="true" />
                </span>
                <span className={`text-sm ${destaque ? "text-white/85" : "text-zinc-700"}`}>{item}</span>
              </li>
            ))}
          </ul>
        </MobileDetails>
      </div>

      <Link
        to="/dashboard/register"
        aria-label={`Escolher plano ${plano.nome}`}
        className={[
          "mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full px-5 py-3 font-semibold transition-all sm:mt-8",
          destaque
            ? "bg-gradient-to-r from-brand-600 to-brand-700 text-white hover:shadow-[0_14px_35px_rgba(124,92,255,0.25)]"
            : "bg-ink text-white hover:bg-black",
        ].join(" ")}
      >
        Escolher plano
      </Link>
    </div>
  );
};

CartaoPlano.propTypes = {
  plano: PropTypes.shape({
    nome: PropTypes.string.isRequired,
    recomendado: PropTypes.bool,
    promessa: PropTypes.string.isRequired,
    perfil: PropTypes.string.isRequired,
    mensal: PropTypes.string.isRequired,
    anual: PropTypes.string.isRequired,
    anualPorMes: PropTypes.string.isRequired,
    economia: PropTypes.string.isRequired,
    base: PropTypes.string,
    destaques: PropTypes.arrayOf(PropTypes.string).isRequired,
  }).isRequired,
  anual: PropTypes.bool.isRequired,
};

const botaoCiclo = (ativo) =>
  [
    "inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
    ativo ? "bg-ink text-white" : "text-zinc-600 hover:text-ink",
  ].join(" ");

/** Seção de preços da Home: cards, alternância mensal/anual, condições e matriz de recursos. */
export default function PlanosPrecos() {
  const [anual, setAnual] = useState(false);
  const [matrizAberta, setMatrizAberta] = useState(false);
  const matrizId = useId();

  return (
    <>
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-brand-700">Planos</span>
        <h2 className="mt-4 text-2xl font-extrabold text-ink sm:text-3xl">Preço fixo por unidade, sem comissão</h2>
        <p className="mt-2 text-sm leading-7 text-zinc-600 sm:text-base">
          Escolha o plano pelo jeito que sua loja funciona. Pedidos ilimitados em todos, e o dinheiro das vendas cai direto na sua conta.
        </p>
      </div>

      <div className="mt-8 flex flex-col items-center gap-3">
        <div role="group" aria-label="Forma de pagamento do plano" className="inline-flex rounded-full border border-zinc-200 bg-white p-1">
          <button type="button" aria-pressed={!anual} onClick={() => setAnual(false)} className={botaoCiclo(!anual)}>
            Mensal
          </button>
          <button type="button" aria-pressed={anual} onClick={() => setAnual(true)} className={botaoCiclo(anual)}>
            Anual
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${anual ? "bg-green-400/20 text-green-300" : "bg-green-50 text-green-700"}`}>
              12 meses pelo preço de 10
            </span>
          </button>
        </div>
        <p className="max-w-xl text-center text-xs leading-5 text-zinc-500" aria-live="polite">
          {anual
            ? "No anual, o valor contratado é o total do ano. O valor por mês aparece só para comparar."
            : "Mensal e anual têm os mesmos recursos. No anual você paga 12 meses pelo preço de 10."}
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-start">
        {PLANOS.map((plano) => <CartaoPlano key={plano.id} plano={plano} anual={anual} />)}
      </div>

      <div className="mt-6 rounded-[28px] border border-zinc-200 bg-white p-6 sm:p-8">
        <h3 className="text-base font-bold text-ink">Como funciona a cobrança</h3>
        <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CONDICOES.map(({ Icon, titulo, texto }) => (
            <li key={titulo} className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50">
                <Icon className="h-4 w-4 text-brand-700" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-ink">{titulo}</p>
                <p className="mt-1 text-sm leading-6 text-zinc-600">{texto}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-6 border-t border-zinc-100 pt-4 text-xs leading-5 text-zinc-500">
          Subir de plano vale na hora, pagando só a diferença proporcional. Descer de plano vale na próxima renovação e não apaga seus dados.
          Segurança, sessões protegidas, backups diários, cópia externa, monitoramento, privacidade e exclusão de dados fazem parte de todos os planos.
        </p>
      </div>

      <div className="mt-6 rounded-[28px] border border-zinc-200 bg-white">
        <button
          type="button"
          aria-expanded={matrizAberta}
          aria-controls={matrizId}
          onClick={() => setMatrizAberta((v) => !v)}
          className="flex min-h-14 w-full items-center justify-between gap-3 rounded-[28px] px-6 py-4 text-left text-base font-bold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:px-8"
        >
          Comparar todos os recursos
          <ChevronDown className={`h-5 w-5 shrink-0 text-zinc-500 transition-transform ${matrizAberta ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
        <div id={matrizId} hidden={!matrizAberta} className="px-3 pb-6 sm:px-8">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <caption className="sr-only">Recursos e limites de cada plano</caption>
              <thead>
                <tr className="border-b border-zinc-200">
                  <th scope="col" className="py-3 pr-3 text-left font-semibold text-zinc-500">Recurso</th>
                  {PLANOS.map((p) => (
                    <th key={p.id} scope="col" className={`w-24 px-2 py-3 text-center font-bold sm:w-32 ${p.recomendado ? "bg-brand-50 text-brand-700" : "text-ink"}`}>
                      {p.nome}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MATRIZ.map(([recurso, ...planos]) => (
                  <tr key={recurso} className="border-b border-zinc-100">
                    <th scope="row" className="py-2.5 pr-3 text-left font-normal text-zinc-700">{recurso}</th>
                    {planos.map((valor, i) => (
                      <td key={PLANOS[i].id} className={`px-2 py-2.5 text-center ${PLANOS[i].recomendado ? "bg-brand-50/60" : ""}`}>
                        <Incluido valor={valor} destaque={Boolean(PLANOS[i].recomendado)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tbody>
                <tr>
                  <th scope="rowgroup" colSpan={4} className="pb-2 pt-6 text-left text-xs font-bold uppercase tracking-[0.12em] text-zinc-500">
                    Limites por unidade
                  </th>
                </tr>
                {LIMITES.map(([limite, ...valores]) => (
                  <tr key={limite} className="border-b border-zinc-100">
                    <th scope="row" className="py-2.5 pr-3 text-left font-normal text-zinc-700">{limite}</th>
                    {valores.map((valor, i) => (
                      <td key={PLANOS[i].id} className={`px-2 py-2.5 text-center ${PLANOS[i].recomendado ? "bg-brand-50/60" : ""}`}>
                        <Limite valor={valor} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
