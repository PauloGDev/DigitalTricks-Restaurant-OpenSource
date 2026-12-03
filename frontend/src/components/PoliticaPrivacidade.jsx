import React from "react";
import { motion } from "framer-motion";
import PageTitle from "../context/PageTitle";

const PoliticaPrivacidade = () => {
  return (
    <div className="bg-gray-950 min-h-screen text-gray-200">
      <PageTitle title="Política de Privacidade" />
      {/* Header */}
      <div className="bg-brand-700 py-16 text-center">
        <motion.h1
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-3xl md:text-5xl font-bold text-white"
        >
          Política de Privacidade
        </motion.h1>
        <p className="mt-4 text-lg text-red-100">
          Transparência e segurança em primeiro lugar.
        </p>
      </div>

      {/* Conteúdo */}
      <div className="max-w-5xl mx-auto px-6 py-16 space-y-12 leading-relaxed">
        {/* Introdução */}
        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">
            1. Introdução
          </h2>
          <p>
            A <strong>Geste</strong>, plataforma de pedidos online para restaurantes
            desenvolvida pela <strong>Digital Tricks</strong>, respeita a sua
            privacidade e está comprometida em proteger os dados pessoais de
            clientes, restaurantes parceiros e visitantes. Os pedidos são feitos
            diretamente ao restaurante escolhido, que também recebe os dados
            necessários para preparar e entregar o pedido. Esta Política de Privacidade
            descreve como coletamos, utilizamos, armazenamos e protegemos as
            informações fornecidas, em conformidade com a{" "}
            <strong>Lei Geral de Proteção de Dados (LGPD - Lei nº 13.709/2018)</strong>, 
            bem como diretrizes internacionais como o{" "}
            <strong>Regulamento Geral sobre a Proteção de Dados (GDPR)</strong>.
          </p>
        </section>

        {/* Coleta */}
        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">
            2. Dados que Coletamos
          </h2>
          <p>Podemos coletar diferentes tipos de informações, incluindo:</p>
          <ul className="list-disc list-inside mt-3 space-y-2 text-gray-300">
            <li>Nome completo, e-mail, telefone, CPF (quando exigido para o pagamento) e endereço de entrega.</li>
            <li>Dados de pagamento: os dados do cartão são enviados diretamente ao Mercado Pago; não armazenamos o número do cartão.</li>
            <li>Histórico de pedidos, observações e pontos do programa de fidelidade de cada restaurante.</li>
            <li>Informações técnicas de acesso, como endereço IP e dados da sessão de login.</li>
          </ul>
        </section>

        {/* Uso */}
        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">
            3. Como Usamos os Dados
          </h2>
          <p>Utilizamos seus dados pessoais para:</p>
          <ul className="list-disc list-inside mt-3 space-y-2 text-gray-300">
            <li>Processar pedidos, pagamentos e entregas, e calcular a taxa de entrega pelo endereço.</li>
            <li>Informar o andamento do pedido, inclusive por WhatsApp.</li>
            <li>Operar o programa de fidelidade do restaurante.</li>
            <li>Manter sua sessão segura e prevenir fraudes e abusos.</li>
            <li>Cumprir obrigações legais e regulatórias.</li>
          </ul>
        </section>

        {/* Compartilhamento */}
        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">
            4. Compartilhamento de Informações
          </h2>
          <p>
            Seus dados não são vendidos ou alugados. No entanto, podemos
            compartilhá-los com:
          </p>
          <ul className="list-disc list-inside mt-3 space-y-2 text-gray-300">
            <li>O restaurante em que você fez o pedido.</li>
            <li>Mercado Pago, para processar pagamentos online.</li>
            <li>Serviços de CEP e mapas, para localizar o endereço e calcular a entrega.</li>
            <li>WhatsApp (Meta), quando o restaurante envia mensagens sobre o pedido.</li>
            <li>Autoridades legais, quando exigido por lei.</li>
          </ul>
        </section>

        {/* Cookies */}
        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">
            5. Uso de Cookies
          </h2>
          <p>
            Usamos apenas cookies e armazenamento local essenciais: manter seu
            login, guardar seu carrinho e lembrar preferências, como o tema da
            tela. Não usamos cookies de publicidade nem ferramentas de
            rastreamento. Você pode apagá-los nas configurações do navegador,
            mas o login e o carrinho deixarão de funcionar até o próximo acesso.
          </p>
        </section>

        {/* Direitos do usuário */}
        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">
            6. Seus Direitos
          </h2>
          <p>
            De acordo com a LGPD e GDPR, você possui os seguintes direitos:
          </p>
          <ul className="list-disc list-inside mt-3 space-y-2 text-gray-300">
            <li>Acessar os dados que mantemos sobre você.</li>
            <li>Corrigir informações incorretas ou desatualizadas.</li>
            <li>Solicitar a exclusão de seus dados.</li>
            <li>Revogar seu consentimento para uso de informações.</li>
            <li>Solicitar a portabilidade dos seus dados.</li>
          </ul>
        </section>

        {/* Segurança */}
        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">
            7. Segurança
          </h2>
          <p>
            Adotamos medidas técnicas e organizacionais rigorosas para proteger
            seus dados contra acessos não autorizados, perdas, alterações ou
            qualquer forma de tratamento inadequado.
          </p>
        </section>

        {/* Alterações */}
        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">
            8. Alterações desta Política
          </h2>
          <p>
            Esta Política de Privacidade pode ser atualizada periodicamente para
            refletir melhorias em nossos serviços ou mudanças na legislação. A
            versão mais recente estará sempre disponível em nosso site.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">9. Contato sobre seus dados</h2>
          <p>
            Para dúvidas sobre privacidade ou solicitações de acesso, correção e
            exclusão de dados, entre em contato com a Digital Tricks pelo e-mail{" "}
            <a className="text-violet-300 underline break-all" href="mailto:contato@digitaltricks.com.br">contato@digitaltricks.com.br</a>.
          </p>
          <p className="mt-3 text-gray-300">
            Informe o restaurante e o telefone ou e-mail usado no cadastro ou no
            pedido para que possamos localizar sua solicitação. Não envie senhas,
            códigos de acesso ou dados completos do cartão.
          </p>
        </section>
      </div>
    </div>
  );
};

export default PoliticaPrivacidade;
