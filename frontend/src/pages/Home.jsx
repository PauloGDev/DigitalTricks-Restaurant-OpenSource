import PropTypes from "prop-types";
import PageTitle from "../context/PageTitle";
import PricingCard from "../components/home/PricingCard";
import FAQItem from "../components/home/FAQItem";
import HeroHome from "../components/home/HeroHome";
import MobileDetails from "../components/home/MobileDetails";
import ContactInvite from "../components/home/ContactInvite";
import BeforeAfterCarousel from "../components/home/BeforeAfterCarousel";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeDollarSign,
  BarChart3,
  Beef,
  Bike,
  CakeSlice,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  CreditCard,
  Fish,
  Gift,
  Headphones,
  IceCreamCone,
  LayoutDashboard,
  LayoutGrid,
  MessageCircle,
  Palette,
  Percent,
  Pizza,
  QrCode,
  ReceiptText,
  Sandwich,
  ShoppingCart,
  Smartphone,
  Soup,
  Store,
  Tag,
  TrendingUp,
  Truck,
  UtensilsCrossed,
  Users,
  X,
  Zap,
} from "lucide-react";

/* Mesmo número do rodapé e do menu. */
const WHATSAPP_URL = "https://wa.me/5585984642900";

/* ------------------------------------------------------------------ */
/*  Conversa de exemplo no estilo do WhatsApp                          */
/*  mensagens: { de: "cliente" | "loja" | "aviso", texto, hora, tom }  */
/* ------------------------------------------------------------------ */

const Conversa = ({ status = "online", mensagens, className = "" }) => (
  <div className={`relative mx-auto w-full max-w-md rounded-[28px] bg-[#efeae2] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.12)] sm:p-5 ${className}`}>
    <div className="flex items-center gap-3 rounded-2xl bg-[#075e54] px-4 py-3 text-white">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15"><Store className="h-4 w-4" aria-hidden="true" /></span>
      <div>
        <p className="text-sm font-bold">Seu restaurante</p>
        <p className="text-[11px] text-white/70">{status}</p>
      </div>
    </div>
    <div className="mt-4 grid gap-2.5 text-sm">
      {mensagens.map((m, i) => {
        if (m.de === "aviso") {
          const cor = m.tom === "perigo" ? "bg-red-100 text-red-700" : m.tom === "sucesso" ? "bg-green-100 text-green-800" : "bg-white/80 text-zinc-600";
          return <p key={i} className={`mx-auto rounded-full px-3 py-1 text-center text-[11px] font-semibold ${cor}`}>{m.texto}</p>;
        }
        const cliente = m.de === "cliente";
        return (
          <div
            key={i}
            className={[
              "max-w-[85%] rounded-2xl px-3.5 py-2 text-ink",
              cliente ? "ml-auto rounded-tr-sm bg-[#d9fdd3]" : "rounded-tl-sm bg-white",
            ].join(" ")}
          >
            {m.texto}
            {m.hora && <span className="mt-0.5 block text-right text-[10px] text-zinc-500">{m.hora}</span>}
          </div>
        );
      })}
    </div>
  </div>
);

Conversa.propTypes = {
  status: PropTypes.string,
  className: PropTypes.string,
  mensagens: PropTypes.arrayOf(
    PropTypes.shape({
      de: PropTypes.oneOf(["cliente", "loja", "aviso"]).isRequired,
      texto: PropTypes.node.isRequired,
      hora: PropTypes.string,
      tom: PropTypes.oneOf(["perigo", "sucesso"]),
    })
  ).isRequired,
};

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
    { Icon: Pizza, label: "Pizzarias" },
    { Icon: Beef, label: "Hamburguerias" },
    { Icon: Fish, label: "Sushi e peixes" },
    { Icon: Soup, label: "Massas e cantinas" },
    { Icon: Sandwich, label: "Lanchonetes" },
    { Icon: IceCreamCone, label: "Açaí e sorvetes" },
    { Icon: CakeSlice, label: "Confeitarias" },
    { Icon: Coffee, label: "Cafés" },
    { Icon: Truck, label: "Food trucks" },
    { Icon: ChefHat, label: "Dark kitchens" },
  ];

  /* ------------------------------------------------------------------ */
  /*  OS TRÊS PILARES                                                    */
  /* ------------------------------------------------------------------ */

  const pilares = [
    {
      Icon: ShoppingCart,
      title: "Vender",
        text: "Receba pedidos pelo cardápio online, sem comissão e sem exigir conta do cliente.",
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
      text: "Responda pelo WhatsApp e reúna as conversas com seus clientes no painel.",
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
      text: "Organize os pedidos da chegada à entrega e acompanhe suas vendas.",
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
      mobileText: "Adicione produtos, fotos e preços. Compartilhe seu link no WhatsApp, Instagram e nas mesas.",
      text: "Cadastre produtos com foto, preço, variações e adicionais. Em minutos, seu restaurante tem um link próprio para divulgar no Instagram, no WhatsApp e nas mesas.",
      img: "/images/home/sushi-flutuando.webp",
    },
    {
      Icon: ShoppingCart,
      title: "O cliente pede sem complicação",
      mobileText: "Ele escolhe, confere o total e pede pelo celular. Sem baixar app ou criar conta.",
      text: "Ele escolhe os itens, informa nome e telefone, escolhe entrega, retirada ou mesa e vê o total antes de confirmar. Sem baixar app e sem criar conta.",
      img: "/images/home/pizza-fatia.webp",
    },
    {
      Icon: UtensilsCrossed,
      title: "Sua equipe prepara e entrega",
      mobileText: "O pedido chega com aviso na cozinha. A equipe acompanha tudo até a entrega.",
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

  const conversaSemGeste = [
    { de: "cliente", texto: "Boa noite! Vocês estão entregando?", hora: "19:42" },
    { de: "cliente", texto: "Pode me mandar o cardápio?", hora: "19:51" },
    { de: "cliente", texto: "Oi? Alguém aí? 😕", hora: "20:03" },
    { de: "cliente", texto: "Deixa, vou pedir em outro lugar.", hora: "20:09" },
    { de: "loja", texto: "Desculpa a demora, estava uma correria aqui! Ainda quer pedir?", hora: "20:34" },
    { de: "aviso", texto: "Cliente pediu no concorrente", tom: "perigo" },
  ];

  const conversaComGeste = [
    { de: "cliente", texto: "Boa noite! Vocês estão entregando?", hora: "19:42" },
    {
      de: "loja",
      hora: "19:42",
      texto: (
        <>
          Olá! Faça seu pedido pelo nosso cardápio, com fotos e preços atualizados:
          <span className="mt-2 flex items-center gap-2 rounded-xl bg-zinc-100 px-3 py-2 text-xs font-semibold text-[#075e54]">
            <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden="true" /> Abrir cardápio
          </span>
        </>
      ),
    },
    { de: "aviso", texto: "Resposta automática em segundos", tom: "sucesso" },
    {
      de: "loja",
      hora: "19:46",
      texto: (
        <>
          <span className="flex items-center gap-1.5 font-semibold text-green-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Pedido #128 confirmado
          </span>
          <span className="mt-1 block text-xs leading-5 text-zinc-600">
            1 Pizza calabresa grande + 1 Refrigerante 2L
            <br />
            Total R$ 62,00 · PIX pago
            <br />
            Entrega em cerca de 40 min
          </span>
        </>
      ),
    },
    { de: "cliente", texto: "Perfeito, obrigado! 😄", hora: "19:47" },
  ];

  /* ------------------------------------------------------------------ */
  /*  COMPARATIVO                                                        */
  /* ------------------------------------------------------------------ */

  const comparisonRows = [
    { Icon: Percent, feature: "Comissão sobre pedidos", gest: "0% em cada venda", others: "Cobrada em cada pedido" },
    { Icon: Users, feature: "Dados dos clientes", gest: "Ficam com você", others: "Ficam com a plataforma" },
    { Icon: Palette, feature: "Sua marca", gest: "Sua página, com a sua cara", others: "Vitrine dividida com concorrentes" },
    { Icon: Tag, feature: "Preço e regras", gest: "Você decide", others: "A plataforma decide" },
    { Icon: Headphones, feature: "Suporte", gest: "Direto com a equipe", others: "Central da plataforma" },
  ];

  const ganhosCanal = [
    { Icon: Percent, value: "0%", label: "Comissão por pedido", desc: "Você paga só o plano. O valor de cada venda fica com você." },
    { Icon: Users, value: "100%", label: "Dos contatos com você", desc: "Nome e telefone de quem pede ficam no seu painel." },
    { Icon: Smartphone, value: "0", label: "Apps para baixar", desc: "O cardápio abre no navegador, direto do link." },
    { Icon: Clock, value: "24h", label: "Cardápio no ar", desc: "O cliente vê o cardápio e os preços a qualquer hora." },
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
      <PageTitle title="Cardápio digital para delivery e restaurante" />

      {/* ==================== HERO ==================== */}
      <HeroHome />

      {/* ==================== TIPOS DE RESTAURANTE ==================== */}
      <section className="border-b border-zinc-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-12 lg:px-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="home-eyebrow">Para qualquer tipo de restaurante</span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">Do rodízio ao lanche da esquina</h2>
            </div>
            <p className="max-w-sm text-sm text-zinc-500">
              Um cardápio que se adapta ao seu jeito de vender: delivery, retirada, mesa ou balcão.
            </p>
          </div>
          <div className="home-types-carousel mt-5 sm:mt-8">
            <div className="home-types-window overflow-hidden">
              <div className="home-types-track">
                {[0, 1].map(copia => (
                  <ul key={copia} className="home-types-group" aria-label={copia === 0 ? "Tipos de restaurante" : undefined} aria-hidden={copia === 1 ? true : undefined}>
                    {restaurantTypes.map(({ Icon, label }) => (
                      <li key={label} className="flex min-w-[180px] shrink-0 items-center gap-2 whitespace-nowrap sm:min-w-[220px] sm:gap-3 rounded-2xl border border-zinc-200 bg-canvas px-4 py-3 text-sm font-bold text-ink">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-brand-700 shadow-sm"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                        {label}
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            </div>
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
          <div className="mt-6 grid gap-3 sm:mt-12 sm:gap-4 lg:grid-cols-3">
            {pilares.map(({ Icon, title, text, points, destaque }) => (
              <article
                key={title}
                className={[
                  "home-pillar flex flex-col overflow-hidden rounded-2xl border sm:rounded-[32px]",
                  destaque ? "border-white/10 bg-ink text-white" : "border-zinc-200 bg-white text-ink",
                ].join(" ")}
              >
                <div className="flex flex-1 flex-col p-4 sm:p-7">
                  <div className="flex items-center gap-3">
                    <span className={`grid h-11 w-11 place-items-center rounded-2xl ${destaque ? "bg-white/10 text-brand-300" : "bg-brand-100 text-brand-700"}`}>
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="text-xl font-extrabold tracking-tight sm:text-2xl">{title}</h3>
                  </div>
                  <p className={`mt-4 text-sm leading-6 ${destaque ? "text-white/70" : "text-zinc-600"}`}>{text}</p>
                  <MobileDetails>
                  <ul className="mt-2 grid gap-2.5 sm:mt-5">
                    {points.map((p) => (
                      <li key={p} className={`flex items-start gap-2 text-sm ${destaque ? "text-white/85" : "text-zinc-700"}`}>
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-500" /> {p}
                      </li>
                    ))}
                  </ul>
                  </MobileDetails>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ==================== PEDIDO NA MESA ==================== */}
        <section id="mesa">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            {/* Ilustração: QR Code da mesa e o celular com o cardápio */}
            <div aria-hidden className="relative mx-auto hidden w-full max-w-lg py-6 sm:block lg:order-1">
              <div className="absolute inset-x-6 inset-y-10 rounded-[48px] bg-gradient-to-br from-brand-100 via-brand-50 to-[#fff1e4]" />

              {/* Display de mesa */}
              <div className="absolute left-0 top-20 z-10 w-32 -rotate-6 rounded-[24px] bg-ink p-3 text-center text-white shadow-[0_30px_60px_rgba(23,21,29,0.35)] sm:top-16 sm:w-48 sm:rounded-[28px] sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/55">Mesa</p>
                <p className="text-3xl font-extrabold leading-none">07</p>
                <div className="mx-auto mt-3 grid aspect-square w-full place-items-center rounded-2xl bg-white p-3">
                  <QrCode className="h-full w-full text-ink" strokeWidth={1.4} />
                </div>
                <p className="mt-3 text-[11px] leading-4 text-white/70">Aponte a câmera e faça seu pedido</p>
              </div>

              {/* Celular */}
              <div className="relative z-0 ml-auto w-[205px] rounded-[36px] border-[7px] border-ink bg-white p-2.5 shadow-[0_40px_80px_rgba(23,21,29,0.25)] sm:mr-6 sm:w-[260px] sm:rounded-[40px] sm:border-[8px] sm:p-3">
                <div className="mx-auto h-1.5 w-16 rounded-full bg-zinc-200" />
                <div className="mt-3 flex items-center justify-between">
                  <p className="text-sm font-extrabold text-ink">Sabor da Praça</p>
                  <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-700">Mesa 07</span>
                </div>
                <div className="mt-3 grid gap-2">
                  {[
                    { img: "/images/home/hero-massa.webp", nome: "Penne", preco: "R$ 42,90" },
                    { img: "/images/home/hero-pizza.webp", nome: "Calabresa", preco: "R$ 52,00" },
                    { img: "/images/home/hero-burger.webp", nome: "Burger", preco: "R$ 34,90" },
                  ].map((item) => (
                    <div key={item.nome} className="flex items-center gap-2.5 rounded-2xl border border-zinc-100 p-2">
                      <img src={item.img} alt="" loading="lazy" decoding="async" className="h-11 w-11 rounded-xl bg-zinc-50 object-contain p-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-ink">{item.nome}</p>
                        <p className="text-[11px] text-zinc-500">{item.preco}</p>
                      </div>
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">+</span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 rounded-2xl bg-ink py-2.5 text-center text-xs font-bold text-white">Fazer pedido · R$ 94,90</p>
              </div>
            </div>

            {/* Texto */}
            <div className="lg:order-2">
              <span className="home-eyebrow">Pedido na mesa</span>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Seu cliente pede direto da mesa, sem esperar o garçom</h2>
              <p className="mt-4 text-base leading-7 text-zinc-600">
                Cada mesa ganha um QR Code. O cliente escaneia, escolhe no cardápio e envia o pedido pelo celular. Sua equipe fica livre para preparar e servir.
              </p>
              <ol className="mt-8 grid gap-5">
                {[
                  { Icon: QrCode, t: "QR Code em cada mesa", d: "Gere os códigos de todas as mesas de uma vez e baixe para imprimir." },
                  { Icon: Smartphone, t: "O cliente pede pelo celular", d: "Sem baixar app e sem criar conta: só nome e telefone." },
                  { Icon: ChefHat, t: "O pedido vai direto para a cozinha", d: "Aparece na hora no painel e na tela da cozinha, com aviso sonoro." },
                ].map(({ Icon, t, d }) => (
                  <li key={t} className="flex gap-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-100 text-brand-700"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <div>
                      <p className="font-bold text-ink">{t}</p>
                      <p className="mt-0.5 text-sm leading-6 text-zinc-600">{d}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-8 flex flex-wrap gap-2">
                {["Menos espera nas mesas", "Sem atendente para anotar", "PIX, cartão ou no caixa"].map((t) => (
                  <span key={t} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-700">
                    <Check className="h-4 w-4 text-green-500" /> {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ==================== COMO FUNCIONA ==================== */}
        <section id="como-funciona">
          <div className="max-w-2xl">
            <span className="home-eyebrow">Como funciona</span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Do cardápio à cozinha em três passos</h2>
            <p className="mt-4 text-base leading-7 text-zinc-600">Simples para quem pede. Organizado para quem prepara.</p>
          </div>
          <div className="home-steps mt-6 space-y-4 sm:mt-12 sm:space-y-12 lg:space-y-6">
            {passos.map(({ Icon, title, text, mobileText, img }, i) => (
              <article key={title} className="home-step grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
                <div className={`home-step-photo relative ${i % 2 ? "lg:order-2" : ""}`}>
                  <img src={img} alt={title} loading="lazy" decoding="async" className="mx-auto aspect-[4/3] w-full max-w-xl rounded-[32px] object-cover shadow-card" />
                  <span className="home-step-number absolute -top-4 left-4 grid h-14 w-14 place-items-center rounded-2xl bg-ink text-xl font-extrabold text-white shadow-lg sm:left-6"><span className="sm:hidden">Passo {String(i + 1).padStart(2, "0")}</span><span className="hidden sm:inline" aria-hidden="true">{i + 1}</span></span>
                </div>
                <div className="home-step-copy max-w-lg">
                  <span className="home-step-icon inline-flex rounded-2xl bg-brand-100 p-3 text-brand-700"><Icon size={24} aria-hidden="true" /></span>
                  <h3 className="mt-5 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h3>
                  <p className="mt-3 text-base leading-7 text-zinc-600"><span className="sm:hidden">{mobileText}</span><span className="hidden sm:inline">{text}</span></p>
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
          <div className="mt-6 grid auto-rows-[120px] grid-cols-2 gap-2 sm:mt-10 sm:auto-rows-[200px] sm:gap-4 lg:grid-cols-4">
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
            <p className="mt-2 text-sm leading-7 text-zinc-600 sm:text-base">A mesma mensagem, às 19:42 de uma sexta-feira. Dois finais diferentes.</p>
          </div>
          <BeforeAfterCarousel>
            {/* Sem a Geste */}
            <article className="flex flex-col rounded-[32px] border border-zinc-200 bg-zinc-100/70 p-5 sm:p-7">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-100"><X className="h-5 w-5 text-red-600" aria-hidden="true" /></span>
                <div>
                  <h3 className="text-xl font-extrabold text-ink">Sem a Geste</h3>
                  <p className="text-sm text-zinc-500">Ninguém viu a mensagem a tempo, e o cliente foi embora.</p>
                </div>
              </div>
              <Conversa status="visto por último hoje às 18:10" mensagens={conversaSemGeste} className="home-comparison-chat mt-4 shadow-none sm:mt-6" />
              <MobileDetails label="O que seu restaurante perde">
              <ul className="mt-auto grid gap-2.5 pt-6">
                {antesDepois.map((linha) => (
                  <li key={linha.sem} className="flex items-start gap-2.5 text-sm text-zinc-600">
                    <X className="mt-0.5 h-4 w-4 shrink-0 text-red-500" aria-hidden="true" /> {linha.sem}
                  </li>
                ))}
              </ul>
              </MobileDetails>
            </article>

            {/* Com a Geste */}
            <article className="flex flex-col rounded-[32px] border border-brand-200 bg-white p-5 shadow-[0_20px_60px_rgba(124,92,255,0.12)] sm:p-7">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-green-100"><Check className="h-5 w-5 text-green-600" aria-hidden="true" /></span>
                <div>
                  <h3 className="text-xl font-extrabold text-ink">Com a Geste</h3>
                  <p className="text-sm text-zinc-500">Resposta na hora, pedido completo e pago em 4 minutos.</p>
                </div>
              </div>
              <Conversa mensagens={conversaComGeste} className="home-comparison-chat mt-4 sm:mt-6" />
              <MobileDetails label="O que muda com a Geste">
              <ul className="mt-auto grid gap-2.5 pt-6">
                {antesDepois.map((linha) => (
                  <li key={linha.com} className="flex items-start gap-2.5 text-sm font-semibold text-ink">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden="true" /> {linha.com}
                  </li>
                ))}
              </ul>
              </MobileDetails>
            </article>
          </BeforeAfterCarousel>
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

          <div className="relative mt-12 grid gap-5 lg:grid-cols-2 lg:gap-6">
            <span aria-hidden className="absolute left-1/2 top-1/2 z-10 hidden h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-canvas bg-white text-sm font-extrabold uppercase text-zinc-400 shadow-lg lg:grid">vs</span>

            {/* Marketplace */}
            <article className="rounded-[32px] border border-zinc-200 bg-white p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-zinc-100 text-zinc-400"><Store className="h-6 w-6" aria-hidden="true" /></span>
                <div>
                  <h3 className="text-xl font-extrabold text-zinc-500">Marketplace</h3>
                  <p className="text-sm text-zinc-400">Você aluga a vitrine de outra empresa</p>
                </div>
              </div>
              <ul className="mt-6">
                {comparisonRows.map(({ Icon, feature, others }) => (
                  <li key={feature} className="flex items-center gap-4 border-t border-zinc-100 py-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-zinc-50 text-zinc-400"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">{feature}</p>
                      <p className="mt-0.5 font-semibold text-zinc-500">{others}</p>
                    </div>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-red-50"><X className="h-4 w-4 text-red-500" aria-label="Desvantagem" /></span>
                  </li>
                ))}
              </ul>
            </article>

            {/* Geste */}
            <article className="relative overflow-hidden rounded-[32px] bg-ink p-6 text-white shadow-[0_30px_80px_rgba(23,21,29,0.25)] sm:p-8">
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,140,60,0.30),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(124,92,255,0.30),transparent_50%)]" />
              <img src="/images/home/hero-burger.webp" alt="" loading="lazy" decoding="async" className="pointer-events-none absolute -right-8 -top-10 w-36 rotate-6 drop-shadow-[0_20px_30px_rgba(0,0,0,0.5)] sm:w-44" />
              <div className="relative flex items-center gap-3 pr-28 sm:pr-36">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700"><Zap className="h-6 w-6 text-white" aria-hidden="true" /></span>
                <div>
                  <h3 className="text-xl font-extrabold">Geste</h3>
                  <p className="text-sm text-white/60">A vitrine, o cliente e a venda são seus</p>
                </div>
              </div>
              <ul className="relative mt-6">
                {comparisonRows.map(({ Icon, feature, gest }) => (
                  <li key={feature} className="flex items-center gap-4 border-t border-white/10 py-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-[#ffb36b]"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-white/45">{feature}</p>
                      <p className="mt-0.5 font-bold text-white">{gest}</p>
                    </div>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-green-500/15"><Check className="h-4 w-4 text-green-400" aria-label="Vantagem" /></span>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </section>

        {/* ==================== OPERAÇÃO CONECTADA ==================== */}
        <section id="operacao">
          <div className="relative overflow-hidden rounded-[32px] bg-ink p-6 text-white sm:p-10 lg:p-12">
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(124,92,255,0.28),transparent_50%),radial-gradient(circle_at_bottom_left,rgba(255,140,60,0.14),transparent_45%)]" />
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
                <div key={area} className="home-operation-card rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-5">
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

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.label} className="home-feature rounded-[32px] border border-zinc-200 bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition-shadow hover:shadow-[0_14px_40px_rgba(0,0,0,0.06)] sm:p-6">
                <div className="flex items-center gap-3 text-sm font-semibold text-brand-700">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-100"><f.icon className="h-5 w-5" aria-hidden="true" /></span>
                  {f.label}
                </div>
                <h3 className="mt-3 text-lg font-bold text-ink">{f.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600">{f.desc}</p>
                <MobileDetails>
                <div className="mt-2 grid gap-2 sm:mt-4">
                  {f.points.map((p) => (
                    <div key={p} className="flex items-center gap-2 text-sm text-zinc-700">
                      <Check className="h-4 w-4 shrink-0 text-brand-500" /> {p}
                    </div>
                  ))}
                </div>
                </MobileDetails>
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
            <Conversa
              mensagens={[
                { de: "cliente", texto: "Oi! Vocês fazem pizza sem lactose?", hora: "20:15" },
                {
                  de: "loja",
                  hora: "20:15",
                  texto: (
                    <>
                      Olá! Faça seu pedido pelo nosso cardápio:
                      <span className="mt-2 flex items-center gap-2 rounded-xl bg-zinc-100 px-3 py-2 text-xs font-semibold text-[#075e54]">
                        <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden="true" /> Abrir cardápio
                      </span>
                    </>
                  ),
                },
                { de: "cliente", texto: "Quero falar com um atendente", hora: "20:16" },
                { de: "aviso", texto: "A equipe assumiu a conversa" },
                { de: "loja", texto: "Fazemos sim! A de frango com catupiry sai com queijo sem lactose. 🍕", hora: "20:17" },
              ]}
            />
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
        <section id="canal-proprio">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative min-h-[470px] overflow-hidden rounded-[32px] bg-gradient-to-br from-brand-600 via-brand-700 to-[#2a1a5c] p-7 text-white sm:col-span-2 sm:min-h-[340px] sm:p-10 lg:row-span-2">
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(255,179,107,0.35),transparent_40%)]" />
              <img src="/images/home/hero-frango.webp" alt="" loading="lazy" decoding="async" className="pointer-events-none absolute -bottom-16 -right-12 w-56 drop-shadow-[0_30px_40px_rgba(0,0,0,0.45)] sm:-bottom-28 sm:-right-20 sm:w-96" />
              <div className="relative max-w-sm">
                <span className="inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-white/85">Canal próprio</span>
                <h2 className="mt-5 text-3xl font-extrabold leading-tight sm:text-4xl">O que muda quando o canal é seu</h2>
                <p className="mt-4 text-sm leading-7 text-white/75 sm:text-base">
                  Cada pedido feito pelo seu link é uma venda sem intermediário e um cliente que volta a falar direto com você.
                </p>
              </div>
            </div>
            {ganhosCanal.map(({ Icon, value, label, desc }) => (
              <div key={label} className="flex flex-col rounded-[28px] border border-zinc-200 bg-white p-6 transition-shadow hover:shadow-[0_14px_40px_rgba(0,0,0,0.06)]">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-100 text-brand-700"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <p className="mt-6 bg-gradient-to-r from-brand-700 to-[#ff7a45] bg-clip-text text-5xl font-extrabold tracking-tight text-transparent">{value}</p>
                <p className="mt-2 font-bold text-ink">{label}</p>
                <p className="mt-1.5 text-sm leading-6 text-zinc-500">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ==================== PAGAMENTOS ==================== */}
        <section id="pagamentos">
          <div className="grid overflow-hidden rounded-[32px] border border-zinc-200 bg-white lg:grid-cols-[0.9fr_1.1fr]">
            {/* Resumo do pedido ilustrativo */}
            <div aria-hidden className="relative grid place-items-center overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-[#2a1a5c] p-6 sm:p-10">
              <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#ffb36b]/30 blur-3xl" />
              <div className="relative w-full max-w-xs rounded-[28px] bg-white p-5 text-ink shadow-[0_30px_80px_rgba(0,0,0,0.35)]">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-zinc-400">Resumo do pedido</p>
                <div className="mt-3 grid gap-1.5 text-sm">
                  <p className="flex justify-between"><span>1x Pizza calabresa</span><span>R$ 52,00</span></p>
                  <p className="flex justify-between"><span>1x Refrigerante 2L</span><span>R$ 10,00</span></p>
                  <p className="mt-1 flex justify-between border-t border-zinc-100 pt-2 font-extrabold"><span>Total</span><span>R$ 62,00</span></p>
                </div>
                <div className="mt-4 grid gap-2 text-sm font-semibold">
                  <p className="flex items-center gap-2.5 rounded-xl border-2 border-brand-600 bg-brand-50 px-3 py-2.5 text-brand-700">
                    <QrCode className="h-4 w-4" /> PIX <CheckCircle2 className="ml-auto h-4 w-4" />
                  </p>
                  <p className="flex items-center gap-2.5 rounded-xl border border-zinc-200 px-3 py-2.5 text-zinc-600"><CreditCard className="h-4 w-4" /> Cartão online</p>
                  <p className="flex items-center gap-2.5 rounded-xl border border-zinc-200 px-3 py-2.5 text-zinc-600"><Bike className="h-4 w-4" /> Pagar na entrega</p>
                </div>
                <p className="mt-4 rounded-xl bg-ink py-3 text-center text-sm font-bold text-white">Confirmar pedido</p>
              </div>
            </div>
            <div className="p-6 sm:p-8 lg:p-10">
              <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-brand-700">Pagamentos</span>
              <h2 className="mt-4 text-2xl font-extrabold text-ink">O cliente paga do jeito que preferir</h2>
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
          <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <span className="home-eyebrow">Perguntas frequentes</span>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Ficou alguma dúvida?</h2>
              <p className="mt-4 max-w-md text-base leading-7 text-zinc-600">
                Reunimos o que os restaurantes mais perguntam antes de começar.
              </p>
              <div className="relative mt-8 overflow-hidden rounded-[28px] bg-ink p-6 text-white sm:p-7">
                <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(124,92,255,0.35),transparent_55%)]" />
                <div className="relative">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10"><MessageCircle className="h-5 w-5 text-green-400" aria-hidden="true" /></span>
                  <h3 className="mt-4 text-lg font-bold">Não achou sua resposta?</h3>
                  <p className="mt-1 text-sm leading-6 text-white/65">Fale com a nossa equipe pelo WhatsApp.</p>
                  <a
                    href={WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-brand-50"
                  >
                    Entrar em contato com o suporte <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </div>
            <div className="divide-y divide-zinc-200 border-y border-zinc-200">
              {faqs.map((item, i) => <FAQItem key={item.q} item={item} numero={i + 1} abertoInicial={i === 0} />)}
            </div>
          </div>
        </section>

        {/* ==================== CTA FINAL ==================== */}
        <section id="comece-hoje">
          <div className="relative overflow-hidden rounded-[40px] bg-gradient-to-br from-brand-600 via-brand-700 to-[#2a1a5c] p-7 text-white sm:p-12 lg:p-14">
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(255,179,107,0.40),transparent_40%),radial-gradient(circle_at_0%_100%,rgba(0,0,0,0.35),transparent_50%)]" />
            <div className="relative grid items-center gap-12 lg:grid-cols-[1.15fr_1fr]">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-white/85">
                  <Zap className="h-3.5 w-3.5 text-yellow-300" /> Comece hoje
                </span>
                <h2 className="mt-6 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">Seu restaurante merece um canal próprio</h2>
                <p className="mt-4 max-w-lg text-base leading-7 text-white/75">
                  Monte o cardápio, divulgue o link e receba pedidos ainda hoje, sem comissão e sem app.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Link to="/dashboard/register" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-7 py-3.5 text-base font-bold text-brand-700 transition-all hover:shadow-[0_14px_35px_rgba(0,0,0,0.25)]">
                    Comece agora <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={botaoWhatsappEscuro}>
                    <MessageCircle className="h-4 w-4 text-green-300" />
                    Entrar em contato com o suporte
                  </a>
                </div>
                <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/70">
                  {["Sem comissão", "Sem app", "Cancele quando quiser"].map((t) => (
                    <span key={t} className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-green-300" /> {t}</span>
                  ))}
                </div>
              </div>

              <div className="relative mx-auto w-full max-w-md">
                <img src="/images/home/hero-wrap.webp" alt="" loading="lazy" decoding="async" className="pointer-events-none absolute -right-2 -top-16 z-10 w-24 rotate-12 drop-shadow-[0_24px_30px_rgba(0,0,0,0.45)] sm:-right-10 sm:-top-20 sm:w-44" />
                <div className="relative rounded-[28px] bg-white p-6 text-ink shadow-[0_30px_80px_rgba(0,0,0,0.35)] sm:p-7">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-zinc-400">Em três passos</p>
                  <ol className="mt-5 grid gap-5">
                    {[
                      { t: "Crie sua conta grátis", d: "Leva poucos minutos e não pede cartão." },
                      { t: "Monte o cardápio", d: "Produtos, fotos, preços e formas de pagamento." },
                      { t: "Divulgue o link", d: "No Instagram, no WhatsApp e nas mesas." },
                    ].map((passo, i) => (
                      <li key={passo.t} className="flex gap-4">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand-100 text-sm font-extrabold text-brand-700">{i + 1}</span>
                        <div>
                          <p className="font-bold">{passo.t}</p>
                          <p className="mt-0.5 text-sm text-zinc-500">{passo.d}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      <ContactInvite />
    </div>
  );
};

export default Home;
