import React, { useState, useEffect } from "react";

/**
 * Aviso informativo: a plataforma usa apenas armazenamento essencial (sessão, carrinho, preferências).
 * Não há cookies de publicidade ou rastreamento; por isso não existe "aceitar/recusar" — só ciência.
 */
const PrivacyNotice = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem("cookiesChoice")) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  const fechar = () => {
    try {
      localStorage.setItem("cookiesChoice", "ciente");
    } catch { /* navegação privada: o aviso volta na próxima visita */ }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Aviso sobre cookies"
      className="fixed bottom-0 left-0 w-full bg-white shadow-md p-4 flex flex-col md:flex-row justify-between items-center gap-3 z-50 border-t border-gray-200"
    >
      <p className="text-xs md:text-sm text-gray-700 max-w-[640px] text-center md:text-left">
        A <strong>Geste</strong> usa apenas cookies e armazenamento essenciais para manter seu login,
        seu carrinho e suas preferências. Não usamos cookies de publicidade nem de rastreamento.{" "}
        <a
          href="/politica-de-privacidade"
          className="underline text-red-700 hover:text-red-800"
        >
          Política de Privacidade
        </a>
      </p>

      <button
        onClick={fechar}
        className="px-5 py-2 bg-red-600 text-white text-xs md:text-sm rounded-lg hover:bg-red-700 transition"
      >
        Entendi
      </button>
    </div>
  );
};

export default PrivacyNotice;
