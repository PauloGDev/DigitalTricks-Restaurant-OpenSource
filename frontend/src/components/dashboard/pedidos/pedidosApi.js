import { apiFetch } from '../../../context/http';
import { API_BASE_URL } from '../../../config/apiConfig';
export async function pedidosApi(path, options = {}) {
  const response = await apiFetch(`${API_BASE_URL}/pedidos/admin${path}`, {
    ...options, headers: { Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json', ...options.headers },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.message || data?.erro || 'Não foi possível concluir a operação. Tente novamente.');
    error.status = response.status;
    throw error;
  }
  return data;
}
