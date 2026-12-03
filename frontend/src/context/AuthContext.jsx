import { createContext, useContext, useEffect, useState } from "react";
import { API_BASE_URL } from "../config/apiConfig.js";
import { refreshSession, invalidateSession } from "./http.js";
import { desativarPush } from "../utils/pushPainel.js";
const AuthContext = createContext();
function decode(token) { try { return JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))); } catch { return null; } }
export function AuthProvider({ children }) {
  const [user,setUser]=useState(null); const [loadingAuth,setLoadingAuth]=useState(true);
  const apply = token => {
    const d=decode(token); if (!d) return;
    // "tipo" distingue o cliente final (type=CLIENTE no token) da equipe do restaurante.
    const next={ token, id:d.id, username:d.sub, roles:d.roles||[], tipo:d.type||null, empresaId:d.empresaId||null, papel:d.papel||null, exp:d.exp };
    localStorage.setItem("token",token);localStorage.setItem("user",JSON.stringify(next));
    if (next.empresaId) localStorage.setItem("empresaId",String(next.empresaId)); else localStorage.removeItem("empresaId");
    setUser(next);
  };
  const clearLocal = () => { invalidateSession();for (const key of ["token","user","empresaId"]) localStorage.removeItem(key);setUser(null); };
  const clear = () => { desativarPush().catch(()=>{});clearLocal(); };
  const logout = async () => { const desativacao=desativarPush().catch(()=>{});clearLocal(); await Promise.all([desativacao,window.fetch(`${API_BASE_URL}/auth/logout`,{method:"POST",credentials:"include"}).catch(()=>{})]); };
  useEffect(() => {
    let active=true;
    const restore=async()=>{
      try { const token=localStorage.getItem("token"); const d=decode(token);
        if (d && d.exp*1000>Date.now()) { if(active) apply(token); }
        else { const fresh=await refreshSession();if(active)apply(fresh); }
      } catch (error) { if(active && error.code!=='SESSION_CHANGED')clear(); } finally { if(active)setLoadingAuth(false); }
    };
    restore();const update=event=>{if(event.type==='storage' && event.key!==null && event.key!=='token')return;const token=localStorage.getItem("token");if(token)apply(token);else clear();};
    window.addEventListener("auth-token",update);window.addEventListener("storage",update);
    return()=>{active=false;window.removeEventListener("auth-token",update);window.removeEventListener("storage",update);};
  },[]);
  useEffect(()=>{
    if(!user?.exp)return;
    const timer=setTimeout(()=>refreshSession().catch(error=>{if(error.code!=='SESSION_CHANGED')clear();}),Math.max(1000,user.exp*1000-Date.now()-60000));
    return()=>clearTimeout(timer);
  },[user?.exp]);
  const login = token => { invalidateSession();apply(token); };
  return <AuthContext.Provider value={{user,login,logout,loadingAuth}}>{children}</AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
