import { Navigate, useLocation, useParams } from 'react-router-dom';

/** Mantém links antigos e o estado de navegação, usando uma única tela de acompanhamento. */
export default function PedidoLegadoRedirect() {
 const { pedidoId } = useParams();
 const { state } = useLocation();
 const id = pedidoId || state?.pedidoId || state?.pedido?.id;
 const valido = /^\d+$/.test(String(id || '')) && Number(id) > 0;
 return <Navigate replace to={valido ? `/pedidos-local/${id}` : '/pedidos-local'} state={state} />;
}
