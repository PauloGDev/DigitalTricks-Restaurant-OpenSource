const SITUACOES = {
  NOVO: { chave: 'aceite', status: 'RECEBIDO', texto: 'aguardando aceite' },
  ATRASO_ACEITE: { chave: 'aceite', status: 'RECEBIDO', texto: 'aguardando aceite' },
  ATRASO_PREPARO: { chave: 'preparo', status: 'EM_PREPARO', texto: 'atrasados no preparo' },
  ATRASO_ENTREGA: { chave: 'entrega', status: 'SAIU_PARA_ENTREGA', texto: 'atrasados na entrega' },
};

/** Controla apenas os avisos temporários; o histórico individual não é alterado. */
export function criarToastsPedidos(toast, { agendar = setTimeout, cancelar = clearTimeout } = {}) {
  const pedidos = new Map();
  const exibidos = new Map();
  let lote;
  let sequencia = 0;

  function remover(id) {
    cancelar(pedidos.get(id)?.timer);
    pedidos.delete(id);
  }

  function renderizar() {
    cancelar(lote);
    lote = null;
    const grupos = new Map();
    for (const [id, item] of pedidos) {
      const chave = item.situacao.chave;
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push({ ...item, id });
    }
    const proximos = new Map();
    for (const [chave, itens] of grupos) {
      if (itens.length > 2) {
        proximos.set(`pedidos-resumo-${chave}`, { itens, texto: `${itens.length} pedidos ${itens[0].situacao.texto}` });
      } else {
        for (const item of itens) proximos.set(`pedido-aviso-${item.id}`, { itens: [item], texto: item.aviso.titulo });
      }
    }
    for (const id of exibidos.keys()) {
      if (!proximos.has(id)) {
        // A remoção programática não equivale a fechar os pedidos do grupo.
        const anterior = exibidos.get(id);
        exibidos.delete(id);
        toast.dismiss(anterior.toastId);
      }
    }
    for (const [id, proximo] of proximos) {
      const anterior = exibidos.get(id);
      // IDs novos evitam colisão com avisos que ainda estão na animação de saída.
      proximo.toastId = anterior?.toastId || `${id}-${++sequencia}`;
      exibidos.set(id, proximo);
      const opcoes = {
        toastId: proximo.toastId,
        // React Toastify adia updates em 100 ms por padrão. Atualizar já evita
        // que um update pendente recrie um aviso após mudança de etapa/logout.
        delay: 0,
        type: proximo.itens.some(item => item.aviso.alerta) ? 'warning' : 'info',
        autoClose: false,
        onClose: () => {
          if (exibidos.get(id) !== proximo) return;
          exibidos.delete(id);
          for (const item of proximo.itens) remover(item.id);
          renderizar();
        },
      };
      if (anterior) toast.update(proximo.toastId, { ...opcoes, render: proximo.texto });
      else toast(proximo.texto, opcoes);
    }
  }

  return {
    adicionar(aviso) {
      const situacao = SITUACOES[aviso.situacaoAviso];
      if (aviso.categoria !== 'pedidos' || !situacao) return false;
      const id = String(aviso.pedidoId);
      remover(id);
      const timer = agendar(() => { remover(id); renderizar(); }, 8000);
      pedidos.set(id, { aviso, situacao, timer });
      // Reúne eventos recebidos juntos antes de mostrar a primeira pilha de avisos.
      if (!lote) lote = agendar(renderizar, 150);
      return true;
    },
    atualizarPedido(pedidoId, status) {
      const id = String(pedidoId);
      const item = pedidos.get(id);
      if (item && status && item.situacao.status !== status) {
        remover(id);
        renderizar();
      }
    },
    limpar() {
      cancelar(lote);
      lote = null;
      for (const id of pedidos.keys()) remover(id);
      const ids = [...exibidos.values()].map(item => item.toastId);
      exibidos.clear();
      for (const id of ids) toast.dismiss(id);
    },
  };
}
