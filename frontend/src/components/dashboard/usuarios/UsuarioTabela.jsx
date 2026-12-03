import { Pencil, Trash2 } from "lucide-react";
import { EmptyState } from "../DashboardUI";

export default function UsuarioTabela({ usuarios, loading, page, totalPages, setPage, abrirModal, excluirUsuario, abrirPerfil }) {
  const identity = u => <div className="dw-person"><span className="dw-avatar" aria-hidden="true">{(u.nome || u.username || "?").slice(0,1).toUpperCase()}</span><div className="min-w-0"><button className="text-left font-bold hover:underline" onClick={()=>abrirPerfil(u.id)}>{u.nome || u.username}</button><p className="dw-muted break-all">{u.email || `@${u.username}`}</p></div></div>;
  const access = u => <div className="flex flex-wrap gap-2"><span className="dw-tag">{u.papel || "ATENDENTE"}</span><span className={`dw-tag ${u.ativo ? "text-emerald-500" : ""}`}>{u.ativo ? "Ativo" : "Inativo"}</span></div>;
  const actions = u => u.papel === "DONO" ? <span className="dw-muted">Proprietário</span> : <div className="flex gap-2"><button className="dw-button" aria-label={`Editar ${u.nome || u.username}`} onClick={()=>abrirModal(u)}><Pencil className="h-4 w-4" />Editar</button><button className="dw-button" aria-label={`Remover ${u.nome || u.username} da equipe`} onClick={()=>excluirUsuario(u.usuarioEmpresaId || u.id)}><Trash2 className="h-4 w-4 text-red-500" /></button></div>;
  if (loading) return <div role="status" className="dw-empty">Carregando equipe…</div>;
  if (!usuarios.length) return <EmptyState title="Nenhuma pessoa encontrada" description="Tente outro nome ou ajuste os filtros de acesso e função." />;
  return <>
    <div className="dw-table-wrap dw-desktop-table"><table className="dw-table"><thead><tr><th>Pessoa</th><th>Função e acesso</th><th>Ações</th></tr></thead><tbody>{usuarios.map(u=><tr key={u.usuarioEmpresaId || u.id}><td>{identity(u)}</td><td>{access(u)}</td><td>{actions(u)}</td></tr>)}</tbody></table></div>
    <div className="dw-mobile-list">{usuarios.map(u=><article className="dw-panel space-y-4" key={u.usuarioEmpresaId || u.id}>{identity(u)}{access(u)}{actions(u)}</article>)}</div>
    <div className="dw-pagination"><span>Página {page+1} de {totalPages}</span><div><button className="dw-button" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Anterior</button><button className="dw-button" disabled={page+1>=totalPages} onClick={()=>setPage(p=>p+1)}>Próxima</button></div></div>
  </>;
}
