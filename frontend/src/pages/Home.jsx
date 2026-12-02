import { Fragment } from "react";
import PageTitle from "../context/PageTitle";
import PricingCard from "../components/home/PricingCard";
import FAQItem from "../components/home/FAQItem";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeDollarSign,
  BarChart3,
  Bike,
  Check,
  CheckCircle2,
  ChefHat,
  CreditCard,
  Gift,
  LayoutDashboard,
  LayoutGrid,
  MessageCircle,
  QrCode,
  ReceiptText,
  ShoppingCart,
  Store,
  TrendingUp,
  UtensilsCrossed,
  X,
  Zap,
} from "lucide-react";

/* Mesmo número do rodapé e do menu. */
const WHATSAPP_URL = "https://wa.me/5585984642900";

const Home = () => {
  /* ------------------------------------------------------------------ */
  /*  PAINEL: prévia do Kanban e do dashboard                            */
  /* ------------------------------------------------------------------ */

  const kanbanPreview = [
    { col: "Recebido", count: 3, color: "text-yellow-400", bg: "bg-yellow-400/10" },
    { col: "Em preparo", count: 2, color: "text-orange-400", bg: "bg-orange-400/10" },
    { col: "Pronto", count: 1, color: "text-blue-400", bg: "bg-blue-400/10" },
    { col: "Entregue", count: 8, color: "text-green-400", bg: "bg-green-400/10" },
  ];

  const dashboardMetrics = [
    { label: "Faturamento", value: "R$ 12.480", delta: "+18%" },
    { label: "Ticket médio", value: "R$ 67,90", delta: "+5%" },
    { label: "Pedidos hoje", value: "42", delta: "+12" },
    { label: "Avaliação", value: "4.8", delta: "+0.2" },
  ];

  /* ------------------------------------------------------------------ */
  /*  TIPOS DE RESTAURANTE                                              */
  /* ------------------------------------------------------------------ */

  const restaurantTypes = [
    { img: "/images/home/pizza-fatia.webp", label: "Pizzarias" },
    { img: "/images/home/burger-bacon.webp", label: "Hamburguerias" },
    { img: "/images/home/sushi-flutuando.webp", label: "Sushi bars" },
    { img: "/images/home/massa.webp", label: "Massas e cantinas" },
    { img: "/images/home/sanduiche.webp", label: "Lanchonetes" },
    { img: "/images/home/peixe.webp", label: "Peixes e grelhados" },
  ];

  /* ------------------------------------------------------------------ */
  /*  OS TRÊS PILARES                                                    */
  /* ------------------------------------------------------------------ */

  const pilares = [
    {
      Icon: ShoppingCart,
      title: "Vender",
      text: "Um cardápio que abre rápido no celular, mostra fotos grandes e deixa o cliente pedir em poucos toques, sem criar conta.",
      img: "/images/home/pizza-recorte.webp",
      points: [
        "Cardápio com fotos, variações e adicionais",
        "Ofertas, cupons e programa de fidelidade",
        "PIX e cartão na hora, ou pagamento na entrega",
        "Delivery, retirada, mesa e agendamento",
      ],
    },
    {
      Icon: MessageCircle,
      title: "Atender",
      text: "Seu WhatsApp responde na hora com o link do cardápio, e a equipe assume a conversa quando o cliente precisa de uma pessoa.",
      img: "/images/home/burger-recorte.webp",
      destaque: true,
      points: [
        "Bot que envia o link para pedir",
        "Conversas no painel, com aviso quando pedem atendente",
        "Confirmação do pedido pelo WhatsApp",
        "Recuperação de senha por código no WhatsApp",
      ],
    },
    {
      Icon: LayoutDashboard,
      title: "Gerenciar",
      text: "Todos os pedidos num só painel, da chegada à entrega, com números que mostram o que vende.",
      img: "/images/home/sushi-recorte.webp",
      points: [
        "Painel em tempo real com alerta sonoro",
        "Tela da cozinha (modo TV)",
        "Pedidos de balcão e telefone no mesmo painel",
        "Faturamento, ticket médio e produtos mais vendidos",
      ],
    },
  ];

  /* ------------------------------------------------------------------ */
  /*  COMO FUNCIONA (com fotos) E GALERIA                               */
  /* ------------------------------------------------------------------ */

  const passos = [
    {
      Icon: Store,
      title: "Monte seu cardápio",
      text: "Cadastre produtos com foto, preço, variações e adicionais. Em minutos, seu restaurante tem um link próprio para divulgar no Instagram, no WhatsApp e nas mesas.",
      img: "/images/home/sushi-recorte.webp",
      recorte: true,
    },
    {
      Icon: ShoppingCart,
      title: "O cliente pede sem complicação",
      text: "Ele escolhe os itens, informa nome e telefone, escolhe entrega, retirada ou mesa e vê o total antes de confirmar. Sem baixar app e sem criar conta.",
      img: "/images/home/pizza-fatia.webp",
    },
    {
      Icon: UtensilsCrossed,
      title: "Sua equipe prepara e entrega",
      text: "O pedido aparece na hora no painel e na tela da cozinha, com som de aviso. Cada etapa fica registrada até a entrega.",
      img: "/images/home/burger-bacon.webp",
    },
  ];

  const galeria = [
    { img: "/images/home/sushi-hashi.webp", label: "Combinados", tag: "Delivery", classe: "col-span-2 row-span-2" },
    { img: "/images/home/massa.webp", label: "Penne ao sugo", tag: "Retirada", classe: "col-span-2 lg:col-span-2" },
    { img: "/images/home/sanduiche.webp", label: "Sanduíche e fritas", tag: "Mesa", classe: "" },
    { img: "/images/home/peixe.webp", label: "Peixe na brasa", tag: "Delivery", classe: "" },
  ];

  /* ------------------------------------------------------------------ */
  /*  ANTES E DEPOIS                                                     */
  /* ------------------------------------------------------------------ */

  const antesDepois = [
    { sem: "WhatsApp lotado e cliente esperando resposta", com: "O bot responde na hora com o link do cardápio" },
    { sem: "Pedido anotado à mão, com item ou endereço errado", com: "O cliente monta o pedido e confere o total antes de enviar" },
    { sem: "Troco e forma de pagamento descobertos na porta", com: "Pagamento escolhido no pedido, com troco já informado" },
    { sem: "Comissão em cada venda do marketplace", com: "0% de comissão no seu canal próprio" },
    { sem: "Ninguém sabe o que mais vende", com: "Faturamento, ticket médio e mais vendidos no painel" },
  ];

  /* ------------------------------------------------------------------ */
  /*  COMPARATIVO                                                        */
  /* ------------------------------------------------------------------ */

  const comparisonRows = [
    { feature: "Comissão sobre pedidos", gest: "0%", others: "Cobrada em cada pedido" },
    { feature: "Dados dos clientes", gest: "Ficam com você", others: "Ficam com a plataforma" },
    { feature: "Sua marca", gest: "Sua página, sua cara", others: "Vitrine dividida com concorrentes" },
    { feature: "Seu preço, sua regra", gest: "Você decide", others: "A plataforma decide" },
    { feature: "Suporte", gest: "Direto com a equipe", others: "Central da plataforma" },
  ];

  /* ------------------------------------------------------------------ */
  /*  OPERAÇÃO CONECTADA                                                 */
  /* ------------------------------------------------------------------ */

  const operacao = [
    { Icon: MessageCircle, area: "WhatsApp", text: "Link do cardápio na hora e atendimento humano quando precisar." },
    { Icon: ChefHat, area: "Cozinha", text: "Pedidos chegam na tela da cozinha em tempo real." },
    { Icon: Bike, area: "Delivery", text: "Frete calculado pela distância e endereço salvo no pedido." },
    { Icon: QrCode, area: "Salão", text: "QR Code nas mesas e pedido direto do celular." },
    { Icon: CreditCard, area: "Pagamentos", text: "PIX e cartão na conta do restaurante, ou pagamento na entrega." },
    { Icon: BarChart3, area: "Gestão", text: "Faturamento, clientes, cupons e fidelidade num só lugar." },
  ];

  /* ------------------------------------------------------------------ */
  /*  RECURSOS                                                           */
  /* ------------------------------------------------------------------ */

  const features = [
    {
      icon: LayoutGrid,
      label: "Cardápio digital",
      title: "Seu cardápio online em minutos",
      desc: "Monte categorias, variações, adicionais e observações. Fotos, descrições e preços sempre atualizados. Seu cliente navega e pede sem ligar, sem app e sem complicação.",
      points: [
        "Variações e opcionais configuráveis",
        "Ofertas com desconto temporário",
        "Busca e filtro por categoria",
        "Fotos e descrições dos produtos",
      ],
    },
    {
      icon: CreditCard,
      label: "Checkout completo",
      title: "Pedido e pagamento no mesmo fluxo",
      desc: "O cliente pede e paga sem sair do cardápio. Mercado Pago integrado com PIX instantâneo e cartão, e o dinheiro cai direto na conta do restaurante.",
      points: [
        "PIX com QR Code na hora",
        "Cartão com token seguro",
        "Parcelamento em até 12x",
        "Pagamento na entrega (dinheiro ou cartão)",
      ],
    },
    {
      icon: ReceiptText,
      label: "Painel de pedidos",
      title: "Organize os pedidos arrastando cards",
      desc: "Recebido, em preparo, pronto e entregue. Controle visual sem papel e sem confusão: arraste entre as colunas e cada mudança fica registrada.",
      points: [
        "Colunas por etapa, com arrastar e soltar",
        "Aviso de novo pedido com som",
        "Modo TV para a cozinha",
        "Histórico de cada mudança",
      ],
    },
    {
      icon: BarChart3,
      label: "Relatórios",
      title: "Números que mostram o que vende",
      desc: "Faturamento, ticket médio, produtos mais vendidos, cancelamentos e clientes que voltam, comparados com o período anterior.",
      points: [
        "Receita por dia e por hora",
        "Ranking dos produtos mais vendidos",
        "Clientes novos e recorrentes",
        "Últimos 7 dias contra os 7 anteriores",
      ],
    },
    {
      icon: QrCode,
      label: "QR Code",
      title: "Pedido na mesa pelo celular",
      desc: "Imprima um QR Code por mesa. O cliente escaneia, vê o cardápio e pede na hora. Serve para salão, balcão e retirada.",
      points: [
        "QR Code por mesa",
        "Link direto para o cardápio",
        "Ideal para salão e autoatendimento",
        "Sem tablet na mesa",
      ],
    },
    {
      icon: Gift,
      label: "Fidelidade e cupons",
      title: "Faça o cliente voltar",
      desc: "Pontos a cada pedido, níveis e recompensas que o cliente resgata no próprio cardápio. Crie cupons com regras de valor mínimo e validade para trazer de volta quem sumiu.",
      points: [
        "Pontos a cada pedido",
        "Níveis e recompensas",
        "Resgate no próprio cardápio",
        "Cupons com valor mínimo e validade",
      ],
    },
  ];

  /* ------------------------------------------------------------------ */
  /*  PAGAMENTOS                                                         */
  /* ------------------------------------------------------------------ */

  const pagamentos = [
    { Icon: BadgeDollarSign, title: "PIX na hora", desc: "QR Code gerado no pedido; o pagamento confirma sozinho." },
    { Icon: CreditCard, title: "Cartão online", desc: "Crédito ou débito pelo Mercado Pago, direto na conta do restaurante." },
    { Icon: ReceiptText, title: "Na entrega ou retirada", desc: "Dinheiro com troco, crédito ou débito na maquininha: você escolhe o que aceita." },
  ];

  /* ------------------------------------------------------------------ */
  /*  PLANOS                                                             */
  /* ------------------------------------------------------------------ */

  const plans = [
    {
      name: "Inicial",
      price: "R$ 97",
      period: "/mês",
      highlight: false,
      description: "Ideal para começar a vender online com seu canal próprio.",
      features: [
        "Página própria do restaurante",
        "Cardápio digital completo",
        "Categorias, variações e adicionais",
        "Checkout com PIX",
        "Até 100 pedidos por mês",
        "Painel de gestão básico",
        "Suporte por email",
      ],
    },
    {
      name: "Profissional",
      price: "R$ 197",
      period: "/mês",
      highlight: true,
      description: "Para restaurantes que querem vender mais e operar com eficiência.",
      features: [
        "Tudo do plano Inicial",
        "PIX + Cartão de crédito",
        "Painel de pedidos em tempo real",
        "Relatórios de vendas completos",
        "Cupons de desconto",
        "Até 500 pedidos por mês",
        "Até 5 usuários na equipe",
        "QR Code para mesas",
        "Suporte por email e chat",
      ],
    },
    {
      name: "Empresarial",
      price: "R$ 397",
      period: "/mês",
      highlight: false,
      description: "Para operações de maior volume e equipes maiores.",
      features: [
        "Tudo do plano Profissional",
        "PIX + Cartão (crédito e débito)",
        "Pedidos ilimitados",
        "WhatsApp com bot e atendimento",
        "Cupons com regras avançadas",
        "Usuários ilimitados na equipe",
        "Suporte prioritário dedicado",
        "Onboarding assistido",
      ],
    },
  ];

  /* Só o que vale para os três planos (os extras de cada um estão nos cards). */
  const tudoIncluso = [
    "Link próprio do restaurante",
    "Cardápio digital com fotos",
    "Pedido sem cadastro",
    "Delivery, retirada e agendamento",
    "0% de comissão por pedido",
    "Sem taxa de adesão",
  ];

  /* ------------------------------------------------------------------ */
  /*  FAQ                                                                */
  /* ------------------------------------------------------------------ */

  const faqs = [
    {
      q: "Preciso baixar algum aplicativo?",
      a: "Não. Você e seus clientes usam pelo navegador, no celular ou no computador.",
    },
    {
      q: "Meu cliente precisa criar conta para pedir?",
      a: "Não. Ele informa nome e telefone e faz o pedido. Se quiser, cria uma senha depois para ver o histórico e juntar pontos.",
    },
    {
      q: "Vocês cobram comissão por pedido?",
      a: "Não. Você paga só o plano. Nos pagamentos online há as taxas do Mercado Pago.",
    },
    {
      q: "Meu cliente pode pagar online?",
      a: "Sim, por PIX ou cartão pelo Mercado Pago, e o dinheiro vai para a conta do restaurante. Também dá para aceitar pagamento na entrega.",
    },
    {
      q: "Consigo lançar pedidos feitos por telefone ou no balcão?",
      a: "Sim. A equipe registra o pedido no painel e ele entra na mesma fila da cozinha.",
    },
    {
      q: "Funciona para mesa e salão?",
      a: "Sim. Gere QR Codes para as mesas, e o cliente pede pelo celular.",
    },
    {
      q: "Dá para agendar pedidos?",
      a: "Sim. O cliente escolhe um horário do mesmo dia, dentro do funcionamento da loja.",
    },
    {
      q: "Como funciona o WhatsApp?",
      a: "Você conecta o número oficial da loja (API da Meta) no painel. O bot envia o link do cardápio, e a equipe responde pelo painel quando o cliente pede atendimento.",
    },
    {
      q: "Os dados dos clientes são meus?",
      a: "Sim. Os pedidos e os contatos ficam no seu painel. Dados de cartão não são guardados.",
    },
  ];

  /* ------------------------------------------------------------------ */
  /*  RENDER                                                             */
  /* ------------------------------------------------------------------ */

  const botaoWhatsappEscuro =
    "inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-3.5 text-base font-semibold text-white transition-all hover:bg-white/10";

  return (
    <div className="home-page min-h-screen bg-canvas text-ink">
      <PageTitle title="Cardápio digital e delivery sem comissão" />

      {/* ==================== HERO ==================== */}
      <section className="home-hero relative overflow-hidden text-white">
        <div aria-hidden className="pointer-events-none absolute -right-40 top-10 h-[620px] w-[620px] rounded-full bg-[radial-gradient(circle,rgba(255,140,60,0.18),transparent_62%)]" />
        <div aria-hidden className="pointer-events-none absolute -left-40 bottom-0 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(124,92,255,0.22),transparent_60%)]" />

        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-32 sm:px-6 sm:pb-24 sm:pt-40 lg:px-12">
          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-10">
            {/* Texto */}
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/80">
                <Store className="h-4 w-4 text-brand-300" />
                Sistema para delivery e restaurantes
              </div>

              <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[56px]">
                <span className="bg-gradient-to-r from-brand-300 to-[#ffb36b] bg-clip-text text-transparent">O delivery que é seu:</span> pedidos, pagamentos e atendimento sem pagar comissão.
              </h1>

              <p className="mt-6 max-w-xl text-base leading-8 text-white/70 sm:text-lg">
                Cardápio digital com fotos, pedido sem criar conta, PIX e cartão na
                hora, painel da cozinha em tempo real e WhatsApp integrado. Tudo no
                link do seu restaurante, sem app e sem taxa por pedido.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/dashboard/register"
                  className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 px-6 py-3.5 text-base font-semibold text-white transition-all hover:shadow-[0_14px_35px_rgba(124,92,255,0.35)]"
                >
                  Comece grátis
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={botaoWhatsappEscuro}>
                  <MessageCircle className="h-4 w-4 text-green-400" />
                  Falar no WhatsApp
                </a>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/60">
                {["Sem comissão por pedido", "Sem app para baixar", "Cliente pede sem cadastro", "Cancele quando quiser"].map((t) => (
                  <span key={t} className="flex items-center gap-1.5">
                    <Check className="h-4 w-4 text-green-400" /> {t}
                  </span>
                ))}
              </div>
            </div>

            {/* Composição com a comida */}
            <div className="relative mx-auto aspect-square w-full max-w-[560px]" aria-hidden>
              <div className="absolute inset-[6%] rounded-full border border-white/10 bg-[radial-gradient(circle_at_35%_30%,rgba(124,92,255,0.35),rgba(17,17,17,0.6)_60%)] shadow-[0_40px_120px_rgba(0,0,0,0.55)]" />
              <div className="absolute inset-[16%] rounded-full border border-dashed border-white/10" />
              <img
                src="/images/home/pizza-recorte.webp"
                alt=""
                width="1000"
                height="652"
                // React 18 só repassa o atributo em minúsculas.
                // eslint-disable-next-line react/no-unknown-property
                fetchpriority="high"
                className="absolute left-1/2 top-1/2 w-[86%] -translate-x-1/2 -translate-y-1/2 rotate-[-8deg] drop-shadow-[0_30px_40px_rgba(0,0,0,0.6)]"
              />
              <img
                src="/images/home/burger-recorte.webp"
                alt=""
                width="900"
                height="770"
                className="home-flutuar absolute -bottom-2 -left-4 w-[44%] drop-shadow-[0_24px_30px_rgba(0,0,0,0.55)] sm:-left-8"
              />
              <img
                src="/images/home/sushi-recorte.webp"
                alt=""
                width="900"
                height="897"
                className="home-flutuar home-flutuar-atraso absolute -right-2 -top-2 w-[34%] drop-shadow-[0_24px_30px_rgba(0,0,0,0.55)] sm:-right-6"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ==================== TIPOS DE RESTAURANTE ==================== */}
      <section className="border-b border-zinc-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="home-eyebrow">Para qualquer tipo de restaurante</span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">Do rodízio ao lanche da esquina</h2>
            </div>
            <p className="max-w-sm text-sm text-zinc-500">
              Pizzarias, hamburguerias, sushi, cantinas, lanchonetes, açaí, confeitarias, cafés, food trucks e dark kitchens.
            </p>
          </div>
          <div className="-mx-4 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-6">
            {restaurantTypes.map((r) => (
              <figure key={r.label} className="group relative aspect-[4/5] w-40 shrink-0 snap-start overflow-hidden rounded-3xl bg-zinc-900 sm:w-auto">
                <img src={r.img} alt={r.label} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                <figcaption className="absolute inset-x-0 bottom-0 p-4 text-sm font-bold text-white">{r.label}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== MAIN CONTENT ==================== */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-12">

        {/* ==================== TRÊS PILARES ==================== */}
        <section id="pilares">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-brand-700">Tudo em uma plataforma</span>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Venda mais, atenda melhor e organize a operação</h2>
            <p className="mt-4 text-base leading-7 text-zinc-600">
              O cardápio vende, o WhatsApp atende e o painel organiza. E o contato de quem compra fica com você, não com o marketplace.
            </p>
          </div>
          <div className="mt-12 grid gap-4 lg:grid-cols-3">
            {pilares.map(({ Icon, title, text, img, points, destaque }) => (
              <article
                key={title}
                className={[
                  "flex flex-col overflow-hidden rounded-[32px] border",
                  destaque ? "border-white/10 bg-ink text-white" : "border-zinc-200 bg-white text-ink",
                ].join(" ")}
              >
                <div
                  className={[
                    "relative h-44 overflow-hidden",
                    destaque
                      ? "bg-[radial-gradient(circle_at_50%_60%,rgba(124,92,255,0.45),transparent_70%)]"
                      : "bg-gradient-to-br from-brand-100 via-brand-50 to-[#fff1e4]",
                  ].join(" ")}
                >
                  <img src={img} alt="" loading="lazy" decoding="async" className="absolute left-1/2 top-[58%] w-[58%] max-w-[240px] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_20px_24px_rgba(23,21,29,0.35)]" />
                </div>
                <div className="flex flex-1 flex-col p-6 sm:p-7">
                  <div className="flex items-center gap-3">
                    <span className={`grid h-11 w-11 place-items-center rounded-2xl ${destaque ? "bg-white/10 text-brand-300" : "bg-brand-100 text-brand-700"}`}>
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="text-2xl font-extrabold tracking-tight">{title}</h3>
                  </div>
                  <p className={`mt-4 text-sm leading-6 ${destaque ? "text-white/70" : "text-zinc-600"}`}>{text}</p>
                  <ul className="mt-5 grid gap-2.5">
                    {points.map((p) => (
                      <li key={p} className={`flex items-start gap-2 text-sm ${destaque ? "text-white/85" : "text-zinc-700"}`}>
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-500" /> {p}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ==================== COMO FUNCIONA ==================== */}
        <section id="como-funciona">
          <div className="max-w-2xl">
            <span className="home-eyebrow">Como funciona</span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Do cardápio à cozinha em três passos</h2>
            <p className="mt-4 text-base leading-7 text-zinc-600">Simples para quem pede. Organizado para quem prepara.</p>
          </div>
          <div className="mt-12 space-y-12 lg:space-y-6">
            {passos.map(({ Icon, title, text, img, recorte }, i) => (
              <article key={title} className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
                <div className={`relative ${i % 2 ? "lg:order-2" : ""}`}>
                  {recorte ? (
                    <div className="relative mx-auto aspect-[4/3] max-w-xl overflow-hidden rounded-[32px] bg-gradient-to-br from-brand-100 via-brand-50 to-[#fff1e4]">
                      <img src={img} alt={title} loading="lazy" decoding="async" className="absolute left-1/2 top-1/2 w-[62%] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_24px_30px_rgba(23,21,29,0.25)]" />
                    </div>
                  ) : (
                    <img src={img} alt={title} loading="lazy" decoding="async" className="mx-auto aspect-[4/3] w-full max-w-xl rounded-[32px] object-cover shadow-card" />
                  )}
                  <span aria-hidden className="absolute -top-4 left-4 grid h-14 w-14 place-items-center rounded-2xl bg-ink text-xl font-extrabold text-white shadow-lg sm:left-6">{i + 1}</span>
                </div>
                <div className="max-w-lg">
                  <span className="inline-flex rounded-2xl bg-brand-100 p-3 text-brand-700"><Icon size={24} aria-hidden="true" /></span>
                  <h3 className="mt-5 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h3>
                  <p className="mt-3 text-base leading-7 text-zinc-600">{text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ==================== GALERIA ==================== */}
        <section id="cardapio-com-fotos">
          <div className="grid items-end gap-6 lg:grid-cols-2">
            <div>
              <span className="home-eyebrow">Cardápio que vende</span>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Seu cliente escolhe com os olhos</h2>
            </div>
            <p className="text-base leading-7 text-zinc-600 lg:max-w-md lg:justify-self-end">
              Foto grande, descrição clara e preço sempre certo. Mude preços e ofertas na hora, sem reimprimir nada, e o cardápio atualiza em todos os celulares.
            </p>
          </div>
          <div className="mt-10 grid auto-rows-[160px] grid-cols-2 gap-4 sm:auto-rows-[200px] lg:grid-cols-4">
            {galeria.map((g) => (
              <figure key={g.img} className={`group relative overflow-hidden rounded-[28px] bg-zinc-900 ${g.classe}`}>
                <img src={g.img} alt={g.label} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                <figcaption className="absolute bottom-0 left-0 right-0 flex items-center justify-between gap-2 p-4 sm:p-5">
                  <span className="text-sm font-bold text-white sm:text-base">{g.label}</span>
                  <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-ink">{g.tag}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* ==================== ANTES E DEPOIS ==================== */}
        <section id="antes-e-depois">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-brand-700">Antes e depois</span>
            <h2 className="mt-4 text-2xl font-extrabold text-ink sm:text-3xl">Sem a Geste e com a Geste</h2>
          </div>
          <div className="mx-auto mt-10 max-w-4xl overflow-hidden rounded-[28px] border border-zinc-200 bg-white">
            <div className="hidden grid-cols-2 text-sm font-bold sm:grid">
              <div className="bg-zinc-100 px-6 py-4 text-zinc-500">Sem a Geste</div>
              <div className="bg-brand-600 px-6 py-4 text-white">Com a Geste</div>
            </div>
            <ul className="divide-y divide-zinc-100">
              {antesDepois.map((linha) => (
                <li key={linha.sem} className="grid sm:grid-cols-2">
                  <p className="flex items-start gap-3 px-5 pb-2 pt-5 text-sm text-zinc-500 sm:px-6 sm:py-5">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-zinc-100"><X className="h-3.5 w-3.5 text-zinc-400" aria-label="Sem a Geste" /></span>
                    {linha.sem}
                  </p>
                  <p className="flex items-start gap-3 px-5 pb-5 pt-2 text-sm font-semibold text-ink sm:bg-brand-50/60 sm:px-6 sm:py-5">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-green-100"><Check className="h-3.5 w-3.5 text-green-600" aria-label="Com a Geste" /></span>
                    {linha.com}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ==================== COMPARATIVO ==================== */}
        <section id="comparativo">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-brand-700">
              Por que ter canal próprio
            </span>
            <h2 className="mt-4 text-2xl font-extrabold text-ink sm:text-3xl">
              Pare de dividir o lucro de <span className="text-brand-700">cada pedido</span>
            </h2>
            <p className="mt-2 text-sm leading-7 text-zinc-600 sm:text-base">
              No marketplace, cada pedido paga comissão e o cliente é da plataforma. Na Geste, o link é seu, o preço é seu e o relacionamento com o cliente também.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-3xl">
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.8fr)] divide-x divide-zinc-100 overflow-hidden rounded-[24px] border border-zinc-200 bg-white">
              <div className="bg-ink p-4" />
              <div className="bg-brand-600 px-2 py-4 text-center text-xs font-bold text-white sm:px-6 sm:text-sm">Geste</div>
              <div className="bg-zinc-100 px-2 py-4 text-center text-xs font-bold text-zinc-500 sm:px-6 sm:text-sm">Marketplaces</div>
              {comparisonRows.map((row, i) => (
                <Fragment key={row.feature}>
                  <div className={`flex items-center bg-white p-2.5 text-sm font-semibold text-ink sm:p-4 ${i < comparisonRows.length - 1 ? "border-b border-zinc-100" : ""}`}>{row.feature}</div>
                  <div className={`flex items-center justify-center bg-white p-2.5 text-center text-sm font-semibold text-ink sm:p-4 ${i < comparisonRows.length - 1 ? "border-b border-zinc-100" : ""}`}>{row.gest}</div>
                  <div className={`flex items-center justify-center bg-brand-50 p-2.5 text-center text-sm text-zinc-500 sm:p-4 ${i < comparisonRows.length - 1 ? "border-b border-zinc-100" : ""}`}>{row.others}</div>
                </Fragment>
              ))}
            </div>
          </div>
        </section>

        {/* ==================== OPERAÇÃO CONECTADA ==================== */}
        <section id="operacao">
          <div className="relative overflow-hidden rounded-[32px] bg-ink p-6 text-white sm:p-10 lg:p-12">
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(124,92,255,0.28),transparent_50%),radial-gradient(circle_at_bottom_left,rgba(255,140,60,0.14),transparent_45%)]" />
            <img src="/images/home/pizza-recorte.webp" alt="" loading="lazy" decoding="async" className="pointer-events-none absolute -right-24 -top-20 hidden w-80 rotate-12 opacity-80 drop-shadow-[0_24px_30px_rgba(0,0,0,0.6)] lg:block" />
            <div className="relative max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/80">
                <Zap className="h-4 w-4 text-yellow-400" /> Operação conectada
              </span>
              <h2 className="mt-5 text-2xl font-extrabold sm:text-3xl">Todo o restaurante no mesmo painel</h2>
              <p className="mt-3 text-sm leading-7 text-white/65 sm:text-base">
                Do primeiro “oi” no WhatsApp até a entrega, cada parte conversa com a outra.
              </p>
            </div>
            <div className="relative mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {operacao.map(({ Icon, area, text }) => (
                <div key={area} className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10"><Icon className="h-5 w-5 text-brand-300" aria-hidden="true" /></span>
                  <h3 className="mt-4 text-base font-bold">{area}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-white/65">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ==================== RECURSOS ==================== */}
        <section id="recursos">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-brand-700">Recursos</span>
            <h2 className="mt-4 text-2xl font-extrabold text-ink sm:text-3xl">Uma plataforma inteira para seu restaurante</h2>
            <p className="mt-2 text-sm leading-7 text-zinc-600 sm:text-base">
              Da vitrine ao pós-venda: cardápio, pagamento, pedidos, números e fidelidade no mesmo lugar.
            </p>
          </div>

          {/* Destaques com foto */}
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            {features.slice(0, 2).map((f, i) => (
              <div key={f.label} className="group overflow-hidden rounded-[32px] border border-zinc-200 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
                <div className="relative h-44 overflow-hidden sm:h-52">
                  <img src={i === 0 ? "/images/home/massa.webp" : "/images/home/sushi-hashi.webp"} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <span className="absolute bottom-4 left-5 inline-flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-brand-700">
                    <f.icon className="h-4 w-4" /> {f.label}
                  </span>
                </div>
                <div className="p-6 sm:p-7">
                  <h3 className="text-lg font-bold text-ink">{f.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-600">{f.desc}</p>
                  <div className="mt-5 grid gap-2 sm:grid-cols-2">
                    {f.points.map((p) => (
                      <div key={p} className="flex items-center gap-2 text-sm text-zinc-700">
                        <Check className="h-4 w-4 shrink-0 text-green-500" /> {p}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {features.slice(2).map((f) => (
              <div key={f.label} className="rounded-[32px] border border-zinc-200 bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition-shadow hover:shadow-[0_14px_40px_rgba(0,0,0,0.06)] sm:p-6">
                <div className="flex items-center gap-2 text-sm font-semibold text-brand-700">
                  <f.icon className="h-4 w-4" /> {f.label}
                </div>
                <h3 className="mt-3 text-lg font-bold text-ink">{f.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600">{f.desc}</p>
                <div className="mt-4 grid gap-2">
                  {f.points.map((p) => (
                    <div key={p} className="flex items-center gap-2 text-sm text-zinc-700">
                      <Check className="h-4 w-4 shrink-0 text-brand-500" /> {p}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ==================== WHATSAPP ==================== */}
        <section id="whatsapp">
          <div className="grid items-center gap-10 overflow-hidden rounded-[32px] border border-zinc-200 bg-white p-6 sm:p-10 lg:grid-cols-2 lg:p-12">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-green-700">
                <MessageCircle className="h-4 w-4" /> WhatsApp integrado
              </span>
              <h2 className="mt-4 text-2xl font-extrabold text-ink sm:text-3xl">Seu WhatsApp vendendo, mesmo na correria</h2>
              <p className="mt-4 text-sm leading-7 text-zinc-600 sm:text-base">
                Quem escreve para a loja recebe na hora o link para pedir. Se precisar de uma pessoa, é só pedir: a equipe recebe o aviso no painel e continua a conversa por lá, com todo o histórico. Quando o pedido é feito pelo site, o cliente recebe a confirmação no WhatsApp.
              </p>
              <p className="mt-5 text-xs text-zinc-500">Conexão pela API oficial do WhatsApp (Meta).</p>
            </div>

            {/* Conversa ilustrativa */}
            <div aria-hidden className="relative mx-auto w-full max-w-md rounded-[28px] bg-[#efeae2] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.12)] sm:p-5">
              <div className="flex items-center gap-3 rounded-2xl bg-[#075e54] px-4 py-3 text-white">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15"><Store className="h-4 w-4" /></span>
                <div>
                  <p className="text-sm font-bold">Seu restaurante</p>
                  <p className="text-[11px] text-white/70">online</p>
                </div>
              </div>
              <div className="mt-4 grid gap-2.5 text-sm">
                <p className="ml-auto max-w-[80%] rounded-2xl rounded-tr-sm bg-[#d9fdd3] px-3.5 py-2 text-ink">Boa noite! Vocês estão entregando?</p>
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-ink">
                  Olá! Faça seu pedido pelo nosso cardápio:
                  <span className="mt-2 flex items-center gap-2 rounded-xl bg-zinc-100 px-3 py-2 text-xs font-semibold text-[#075e54]">
                    <UtensilsCrossed className="h-3.5 w-3.5" /> Abrir cardápio
                  </span>
                </div>
                <p className="ml-auto max-w-[80%] rounded-2xl rounded-tr-sm bg-[#d9fdd3] px-3.5 py-2 text-ink">Quero falar com um atendente</p>
                <p className="mx-auto rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-zinc-600">A equipe assumiu a conversa</p>
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-ink">
                  <span className="flex items-center gap-1.5 font-semibold text-green-700"><CheckCircle2 className="h-4 w-4" /> Pedido confirmado</span>
                  <span className="mt-1 block text-xs text-zinc-500">Você recebe a atualização por aqui.</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== PAINEL (KANBAN / DASHBOARD) ==================== */}
        <section id="painel">
          <div className="grid overflow-hidden rounded-[32px] border border-white/10 bg-ink lg:grid-cols-2">
            <div className="p-6 sm:p-8 lg:p-10">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/80">
                <ReceiptText className="h-4 w-4 text-brand-300" /> Painel de pedidos
              </span>
              <h2 className="mt-5 text-2xl font-extrabold text-white sm:text-3xl">Veja todos os pedidos em tempo real</h2>
              <p className="mt-3 max-w-md text-sm leading-7 text-white/65 sm:text-base">
                Arraste entre as colunas para mudar o status, e cada mudança fica registrada. Um aviso com som chama a equipe quando um novo pedido entra.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {kanbanPreview.map((k) => (
                  <div key={k.col}>
                    <p className={`text-sm font-semibold ${k.color}`}>{k.col}</p>
                    <div className={`mt-2 rounded-2xl ${k.bg} border border-white/5 p-3`}>
                      <p className={`text-2xl font-extrabold ${k.color}`}>{k.count}</p>
                      <p className="mt-0.5 text-xs text-white/65">pedidos</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/dashboard/register" className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:shadow-[0_14px_35px_rgba(124,92,255,0.25)]">Comece grátis</Link>
                <span className="inline-flex items-center gap-1.5 rounded-2xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white">
                  <Zap className="h-4 w-4 text-yellow-400" /> Aviso sonoro de novo pedido
                </span>
              </div>
            </div>

            <div className="relative border-t border-white/10 bg-gradient-to-br from-white/5 to-transparent p-6 sm:p-8 lg:border-l lg:border-t-0 lg:p-10">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/80">
                <BarChart3 className="h-4 w-4 text-brand-300" /> Relatórios
              </span>
              <h2 className="mt-5 text-2xl font-extrabold text-white sm:text-3xl">Números que ajudam a vender mais</h2>
              <p className="mt-3 max-w-md text-sm leading-7 text-white/65 sm:text-base">
                Faturamento por dia, ticket médio, clientes que voltam, produtos mais vendidos e motivos de cancelamento, comparados com a semana anterior.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-3">
                {dashboardMetrics.map((m) => (
                  <div key={m.label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-white/65">{m.label}</p>
                    <p className="mt-1 text-xl font-extrabold text-white">{m.value}</p>
                    <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-green-400"><TrendingUp className="h-3 w-3" /> {m.delta}</p>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-white/45">Valores ilustrativos.</p>
            </div>
          </div>
        </section>

        {/* ==================== NÚMEROS ==================== */}
        <section>
          <div className="relative overflow-hidden rounded-[32px] p-8 text-center text-white sm:p-12">
            <img src="/images/home/peixe.webp" alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-brand-700/95 via-brand-700/85 to-[#2a1a5c]/90" />
            <div className="relative">
              <h2 className="text-2xl font-extrabold sm:text-3xl">O que muda quando o canal é seu</h2>
              <div className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
                {[
                  { value: "0%", label: "Comissão por pedido" },
                  { value: "100%", label: "Dos contatos dos clientes com você" },
                  { value: "0", label: "Apps para o cliente baixar" },
                  { value: "24h", label: "Cardápio no ar" },
                ].map((s) => (
                  <div key={s.label}>
                    <p className="text-3xl font-extrabold sm:text-4xl">{s.value}</p>
                    <p className="mt-1 text-sm text-white/80">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ==================== PAGAMENTOS ==================== */}
        <section id="pagamentos">
          <div className="grid overflow-hidden rounded-[32px] border border-zinc-200 bg-white lg:grid-cols-[0.9fr_1.1fr]">
            <div className="relative min-h-[260px]">
              <img src="/images/home/sanduiche.webp" alt="Sanduíche com batatas" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-black/10" />
              <div className="absolute bottom-0 left-0 p-6 text-white sm:p-8 lg:hidden">
                <h2 className="text-2xl font-extrabold">O cliente paga do jeito que preferir</h2>
              </div>
            </div>
            <div className="p-6 sm:p-8 lg:p-10">
              <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-brand-700">Pagamentos</span>
              <h2 className="mt-4 hidden text-2xl font-extrabold text-ink lg:block">O cliente paga do jeito que preferir</h2>
              <p className="mt-2 text-sm leading-7 text-zinc-600">
                Pedido e pagamento no mesmo fluxo, sem redirecionar e sem o cliente desistir no meio.
              </p>
              <div className="mt-6 grid gap-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                {pagamentos.map((item) => (
                  <div key={item.title} className="rounded-2xl border border-zinc-200 bg-canvas p-4">
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-ink"><item.Icon className="h-5 w-5 text-white" /></div>
                    <h3 className="mt-3 text-sm font-bold text-ink">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-5 text-zinc-600">{item.desc}</p>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-zinc-500">Taxas do Mercado Pago nos pagamentos online.</p>
            </div>
          </div>
        </section>

        {/* ==================== PLANOS ==================== */}
        <section id="planos">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-brand-700">Planos</span>
            <h2 className="mt-4 text-2xl font-extrabold text-ink sm:text-3xl">Preço fixo, sem comissão e sem surpresa</h2>
            <p className="mt-2 text-sm leading-7 text-zinc-600 sm:text-base">
              Você paga um valor mensal e fica com 100% das vendas do seu canal. Sem fidelidade e sem taxa de adesão.
            </p>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {plans.map((plan) => <PricingCard key={plan.name} plan={plan} />)}
          </div>
          <div className="mt-6 rounded-[28px] border border-zinc-200 bg-white p-6 sm:p-8">
            <h3 className="text-base font-bold text-ink">Em todos os planos</h3>
            <ul className="mt-4 grid gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {tudoIncluso.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-zinc-700">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-500" /> {item}
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-6 text-center text-sm text-zinc-500"><strong>Plano anual</strong> com até 20% de desconto.</p>
        </section>

        {/* ==================== FAQ ==================== */}
        <section id="faq">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-brand-700">FAQ</span>
            <h2 className="mt-4 text-2xl font-extrabold text-ink sm:text-3xl">Perguntas frequentes</h2>
            <p className="mt-2 text-sm leading-7 text-zinc-600">Tudo que um restaurante costuma perguntar antes de começar.</p>
          </div>
          <div className="mx-auto mt-8 grid max-w-3xl gap-3">
            {faqs.map((item) => <FAQItem key={item.q} item={item} />)}
          </div>
        </section>

        {/* ==================== CTA FINAL ==================== */}
        <section>
          <div className="relative overflow-hidden rounded-[32px] border border-white/10 bg-ink p-8 text-center sm:p-12 lg:p-16">
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(124,92,255,0.22),transparent_45%),radial-gradient(circle_at_top_right,rgba(255,140,60,0.16),transparent_40%)]" />
            <img src="/images/home/burger-recorte.webp" alt="" loading="lazy" decoding="async" className="pointer-events-none absolute -bottom-10 -left-10 hidden w-64 opacity-90 drop-shadow-[0_24px_30px_rgba(0,0,0,0.6)] lg:block xl:w-72" />
            <img src="/images/home/pizza-recorte.webp" alt="" loading="lazy" decoding="async" className="pointer-events-none absolute -right-16 -top-12 hidden w-72 rotate-12 opacity-90 drop-shadow-[0_24px_30px_rgba(0,0,0,0.6)] lg:block xl:w-80" />
            <div className="relative mx-auto max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/70">
                <Zap className="h-3.5 w-3.5 text-yellow-400" /> Comece hoje
              </div>
              <h2 className="mt-6 text-3xl font-extrabold leading-tight text-white sm:text-4xl">
                Seu restaurante merece um canal <span className="text-brand-300">próprio</span>
              </h2>
              <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-zinc-400 sm:text-base">
                Monte o cardápio, divulgue o link e receba pedidos ainda hoje, sem comissão e sem app.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link to="/dashboard/register" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 px-8 py-3.5 text-base font-semibold text-white transition-all hover:shadow-[0_14px_35px_rgba(124,92,255,0.28)]">
                  Comece agora <ArrowRight className="h-4 w-4" />
                </Link>
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={botaoWhatsappEscuro}>
                  <MessageCircle className="h-4 w-4 text-green-400" />
                  Falar no WhatsApp
                </a>
              </div>
              <div className="mt-6 flex flex-wrap justify-center gap-5 text-xs text-zinc-500">
                {["Sem comissão", "Sem app", "Cliente pede sem cadastro", "Cancele quando quiser"].map((t) => (
                  <span key={t} className="flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-green-500" /> {t}</span>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Home;
