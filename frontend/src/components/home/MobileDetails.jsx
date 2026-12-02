import PropTypes from "prop-types";

/** Conteúdo completo no desktop; detalhes opcionais para uma leitura curta no celular. */
export default function MobileDetails({ children, label = "Ver recursos" }) {
  return <>
    <div className="hidden sm:block">{children}</div>
    <details className="home-mobile-details sm:hidden">
      <summary className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold underline underline-offset-4">{label}</summary>
      {children}
    </details>
  </>;
}
MobileDetails.propTypes = { children: PropTypes.node.isRequired, label: PropTypes.string };
