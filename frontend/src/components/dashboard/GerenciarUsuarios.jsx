import { Workspace, PageHeading, Metrics } from "./DashboardUI";
import { apiFetch as fetch } from "../../context/http.js";
import { API_BASE_URL } from "../../config/apiConfig.js";
import { useState, useEffect, useMemo, useCallback } from "react";
import { AnimatePresence } from "framer-motion";
import {
  Search,
  Plus,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

import UsuarioTabela from "./usuarios/UsuarioTabela";
import UsuarioModalNovo from "./usuarios/UsuarioModalNovo";
import UsuarioModalEdicao from "./usuarios/UsuarioModalEdicao";
import ConfirmDialog from "./ConfirmDialog";
import UsuarioPerfilModal from "./usuarios/UsuarioPerfilDrawer";

const API_URL = API_BASE_URL;

const papeisPermitidos = ["DONO", "GERENTE", "ATENDENTE", "ENTREGADOR"];

const cx = (...classes) => classes.filter(Boolean).join(" ");

const getAuthToken = (user) => user?.token || localStorage.getItem("token") || "";

const parseApiError = async (res, fallback) => {
  try {
    const text = await res.text();
    return text || fallback;
  } catch {
    return fallback;
  }
};

const GerenciarUsuarios = ({ empresaId, isDark = true }) => {
  const { user } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");

  const [filtro, setFiltro] = useState("");
  const [busca, setBusca] = useState("");
  const [papelFiltro, setPapelFiltro] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 5;

  const [modalOpen, setModalOpen] = useState(false);
  const [modalNovo, setModalNovo] = useState(false);
  const [usuarioSelecionado, setUsuarioSelecionado] = useState(null);

  const [novoUsuario, setNovoUsuario] = useState({
    usuarioId: "",
    papel: "ATENDENTE",
  });

  const [perfil, setPerfil] = useState(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [usuarioParaExcluir, setUsuarioParaExcluir] = useState(null);

  const fetchUsuarios = useCallback(async () => {
    if (!empresaId) {
      setUsuarios([]);
      setErro("Nenhuma empresa selecionada.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setErro("");

      const token = getAuthToken(user);

      const res = await fetch(`${API_URL}/empresas/${empresaId}/usuarios`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const msg = await parseApiError(
          res,
          "Não foi possível carregar a equipe."
        );
        throw new Error(msg);
      }

      const data = await res.json();
      const lista = Array.isArray(data) ? data : [];

      setUsuarios(lista.filter(item => papeisPermitidos.includes(String(item?.papel || "").toUpperCase())));
      setPage(0);
    } catch (err) {
      console.error("Erro ao buscar usuários:", err);
      setUsuarios([]);
      setErro(err?.message || "Erro ao carregar equipe.");
    } finally {
      setLoading(false);
    }
  }, [empresaId, user]);

  useEffect(() => {
    fetchUsuarios();
  }, [fetchUsuarios]);

  const usuariosFiltrados = useMemo(() => usuarios.filter(u => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return (!termo || [u.nome, u.username, u.email].some(v => String(v || "").toLocaleLowerCase("pt-BR").includes(termo))) &&
      (!filtro || (filtro === "ATIVO" ? u.ativo : !u.ativo)) && (!papelFiltro || u.papel === papelFiltro);
  }), [usuarios, busca, filtro, papelFiltro]);
  const usuariosPaginados = usuariosFiltrados.slice(page * pageSize, (page + 1) * pageSize);
  const totalPages = Math.max(1, Math.ceil(usuariosFiltrados.length / pageSize));
  useEffect(() => { setPage(0); }, [busca, filtro, papelFiltro]);

  const abrirPerfil = async (usuarioId) => {
    try {
      const token = getAuthToken(user);
      const res = await fetch(`${API_URL}/perfis/${usuarioId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const msg = await parseApiError(
          res,
          "Não foi possível carregar o perfil."
        );
        throw new Error(msg);
      }

      const data = await res.json();
      setPerfil(data);
    } catch (err) {
      console.error("Erro ao abrir perfil:", err);
    }
  };

  const criarUsuario = async () => {
    try {
      const token = getAuthToken(user);

      const res = await fetch(`${API_URL}/empresas/${empresaId}/usuarios`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          usuarioId: Number(novoUsuario.usuarioId),
          papel: novoUsuario.papel,
        }),
      });

      if (!res.ok) {
        const msg = await parseApiError(
          res,
          "Não foi possível vincular o usuário."
        );
        throw new Error(msg);
      }

      await fetchUsuarios();
      setModalNovo(false);
      setNovoUsuario({
        usuarioId: "",
        papel: "ATENDENTE",
      });
    } catch (err) {
      console.error("Erro ao criar vínculo:", err);
      alert(err?.message || "Erro ao vincular usuário.");
    }
  };

  const atualizarUsuario = async () => {
    try {
      const token = getAuthToken(user);

      const res = await fetch(
      `${API_URL}/empresas/${empresaId}/usuarios/${usuarioSelecionado.usuarioEmpresaId || usuarioSelecionado.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            papel: usuarioSelecionado.papel,
            ativo: usuarioSelecionado.ativo,
          })
        }
      );

      if (!res.ok) {
        const msg = await parseApiError(
          res,
          "Não foi possível atualizar o usuário."
        );
        throw new Error(msg);
      }

      await fetchUsuarios();
      setModalOpen(false);
    } catch (err) {
      console.error("Erro ao atualizar usuário:", err);
      alert(err?.message || "Erro ao atualizar usuário.");
    }
  };

  const excluirUsuario = async () => {
    try {
      const token = getAuthToken(user);

      const res = await fetch(
        `${API_URL}/empresas/${empresaId}/usuarios/${usuarioParaExcluir}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!res.ok) {
        const msg = await parseApiError(
          res,
          "Não foi possível remover o usuário."
        );
        throw new Error(msg);
      }

      await fetchUsuarios();
      setConfirmOpen(false);
      setUsuarioParaExcluir(null);
    } catch (err) {
      console.error("Erro ao excluir usuário:", err);
      alert(err?.message || "Erro ao remover usuário.");
    }
  };

  return (
    <Workspace isDark={isDark}>
      <PageHeading title="Equipe" description="Defina quem participa da operação e o acesso de cada pessoa."
        actions={<><button className="dw-button" disabled={loading} onClick={fetchUsuarios}><RefreshCw className="h-4 w-4" />Atualizar</button><button className="dw-button dw-button-primary" onClick={() => setModalNovo(true)}><Plus className="h-4 w-4" />Vincular pessoa</button></>} />
      <Metrics items={[{label:"Pessoas na equipe",value:usuarios.length},{label:"Acessos ativos",value:usuarios.filter(u=>u.ativo).length},{label:"Entregadores ativos",value:usuarios.filter(u=>u.ativo && u.papel === "ENTREGADOR").length}]} />
      <div className="dw-toolbar">
        <label className="dw-search"><Search /><input aria-label="Buscar pessoa da equipe" placeholder="Buscar por nome ou e-mail…" value={busca} onChange={e=>setBusca(e.target.value)} /></label>
        <select className="dw-select" aria-label="Situação do acesso" value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="">Todos os acessos</option><option value="ATIVO">Ativos</option><option value="INATIVO">Inativos</option></select>
        <select className="dw-select" aria-label="Função na equipe" value={papelFiltro} onChange={e=>setPapelFiltro(e.target.value)}><option value="">Todas as funções</option>{papeisPermitidos.map(p=><option key={p}>{p}</option>)}</select>
      </div>
      <div
        className={cx(
          "rounded-3xl border p-4 backdrop-blur-xl",
          isDark
            ? "border-white/10 bg-[#121212]/95"
            : "border-zinc-200 bg-white"
        )}
      >
        {erro && !loading ? (
          <div
            className={cx(
              "rounded-2xl border p-8 text-center",
              isDark
                ? "border-red-500/20 bg-red-500/10 text-red-200"
                : "border-red-200 bg-red-50 text-red-700"
            )}
          >
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-red-500/10">
              <AlertCircle className="h-5 w-5" />
            </div>
            <p className="font-bold">Erro ao carregar equipe</p>
            <p className="mt-1 text-sm opacity-80">{erro}</p>

            <button
              type="button"
              onClick={fetchUsuarios}
              className={cx(
                "mt-4 inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold transition",
                isDark
                  ? "bg-white/10 text-white hover:bg-white/15"
                  : "bg-white text-red-700 hover:bg-red-100"
              )}
            >
              <RefreshCw className="h-4 w-4" />
              Tentar novamente
            </button>
          </div>
        ) : (
          <UsuarioTabela
            usuarios={usuariosPaginados}
            loading={loading}
            page={page}
            totalPages={totalPages}
            setPage={setPage}
            abrirModal={(u) => {
              setUsuarioSelecionado(u);
              setModalOpen(true);
            }}
            excluirUsuario={(id) => {
              setUsuarioParaExcluir(id);
              setConfirmOpen(true);
            }}
            abrirPerfil={abrirPerfil}
            isDark={isDark}
          />
        )}
      </div>

      <AnimatePresence>
        {modalOpen && (
          <UsuarioModalEdicao
            usuarioSelecionado={usuarioSelecionado}
            setUsuarioSelecionado={setUsuarioSelecionado}
            onClose={() => setModalOpen(false)}
            onSave={atualizarUsuario}
            isDark={isDark}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {modalNovo && (
          <UsuarioModalNovo
            novoUsuario={novoUsuario}
            setNovoUsuario={setNovoUsuario}
            onClose={() => setModalNovo(false)}
            onCreate={criarUsuario}
            isDark={isDark}
          />
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={confirmOpen}
        title="Remover usuário"
        message="Deseja realmente remover este usuário?"
        onConfirm={excluirUsuario}
        onCancel={() => setConfirmOpen(false)}
      />

      <AnimatePresence>
        {perfil && (
          <UsuarioPerfilModal
            perfil={perfil}
            onClose={() => setPerfil(null)}
          />
        )}
      </AnimatePresence>
    </Workspace>
  );
};

export default GerenciarUsuarios;