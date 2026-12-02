import { useEffect, useState, type ReactNode } from 'react'
import { useSeo } from '../../lib/seo'

const DOCS = [
  ['termos', 'Termos de uso'],
  ['privacidade', 'Política de privacidade'],
  ['cookies', 'Política de cookies'],
  ['lgpd', 'LGPD e seus direitos']
] as const

const H3 = ({ children }: { children: ReactNode }) => <h3 className="mt-8 mb-2 text-[17px] font-medium text-ink">{children}</h3>
const P = ({ children }: { children: ReactNode }) => <p className="max-w-[720px] text-soft">{children}</p>
const UL = ({ items }: { items: ReactNode[] }) => (
  <ul className="my-2 max-w-[720px] list-disc space-y-1.5 pl-5 text-soft">
    {items.map((x, i) => (
      <li key={i}>{x}</li>
    ))}
  </ul>
)
const Table = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <div className="my-4 max-w-[720px] overflow-x-auto" tabIndex={0} role="region" aria-label={head.join(', ')}>
    <table className="w-full text-left text-sm">
      <thead>
        <tr>
          {head.map(h => (
            <th key={h} className="border-b border-line py-3 pr-3 font-mono text-xs font-normal tracking-wider text-muted">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r[0]}>
            {r.map((c, i) => (
              <td key={i} className="border-b border-line py-3 pr-3 align-top text-soft">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)
const Block = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section id={id} className="mt-14 border-t border-line pt-14 leading-[1.75]">
    <h2 className="mb-4 font-serif text-[44px]">{title}</h2>
    {children}
  </section>
)

export const Legal = () => {
  const [active, setActive] = useState('termos')
  useSeo({
    title: 'Termos, privacidade e LGPD',
    description: 'Termos de uso, política de privacidade, política de cookies e direitos do titular conforme a LGPD.',
    path: '/legal'
  })

  useEffect(() => {
    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setActive(e.target.id)), {
      rootMargin: '-40% 0px -55% 0px'
    })
    DOCS.forEach(([id]) => {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [])

  return (
    <main className="relative z-10 mx-auto grid max-w-[1180px] gap-8 px-5 pt-36 pb-28 md:px-10 lg:grid-cols-[240px_1fr] lg:gap-18">
      <aside className="self-start lg:sticky lg:top-28">
        <p className="mb-3.5 font-mono text-xs tracking-[.14em] text-muted">DOCUMENTOS</p>
        {DOCS.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className={`block border-l py-2 pl-3.5 text-[15px] transition ${active === id ? 'border-sap text-sap' : 'border-line text-muted hover:text-ink'}`}
          >
            {label}
          </a>
        ))}
      </aside>
      <div>
        <h1 className="h-display text-[clamp(48px,6vw,80px)]">
          Transparência sobre <em>seus dados.</em>
        </h1>
        <p className="mt-4.5 font-mono text-xs text-muted">ÚLTIMA ATUALIZAÇÃO: 30 DE NOVEMBRO DE 2026</p>
        <p className="mt-2 text-sm text-muted">
          Documento modelo criado para um projeto de portfólio. Antes de uso comercial, revise com assessoria jurídica.
        </p>

        <Block id="termos" title="Termos de uso">
          <H3>1. Aceitação</H3>
          <P>
            Ao criar uma conta ou usar o Lastro, você concorda com estes termos. Se estiver usando em nome de um escritório, declara ter
            poderes para aceitá-los por ele.
          </P>
          <H3>2. O serviço</H3>
          <P>
            O Lastro recebe documentos fiscais e extratos bancários enviados por você, extrai as informações com software e agentes de
            inteligência artificial e sugere a conciliação entre eles. O resultado é uma ferramenta de apoio e não substitui a análise e a
            responsabilidade técnica do profissional contábil.
          </P>
          <H3>3. Sua conta</H3>
          <UL
            items={[
              'Você é responsável pelas credenciais de acesso e por tudo que for feito com elas.',
              'Os dados cadastrais precisam ser verdadeiros e mantidos atualizados.',
              'Avise imediatamente qualquer uso não autorizado em seguranca@lastro.app.'
            ]}
          />
          <H3>4. Uso permitido</H3>
          <P>
            É proibido usar o serviço para fins ilícitos, enviar documentos sem base legal para tratá-los, tentar acessar dados de outros
            escritórios, fazer engenharia reversa ou sobrecarregar a infraestrutura de forma intencional.
          </P>
          <H3>5. Planos e pagamento</H3>
          <P>
            Os planos pagos são cobrados mensalmente de forma antecipada. O cancelamento pode ser feito a qualquer momento e passa a valer
            no fim do ciclo vigente, sem multa.
          </P>
          <H3>6. Propriedade dos dados</H3>
          <P>
            Os documentos e dados enviados continuam sendo seus. Você pode exportá-los a qualquer momento. Após o cancelamento, os dados
            ficam disponíveis para exportação por 30 dias e depois são excluídos, salvo obrigação legal de guarda.
          </P>
          <H3>7. Disponibilidade</H3>
          <P>
            Buscamos disponibilidade contínua, mas podem ocorrer interrupções para manutenção ou por falhas de terceiros. O plano Floresta
            conta com SLA de 99,9% definido em contrato próprio.
          </P>
          <H3>8. Limitação de responsabilidade</H3>
          <P>
            O Lastro não responde por decisões tomadas exclusivamente com base nas sugestões automáticas sem a devida revisão profissional,
            nem por documentos enviados com informações incorretas.
          </P>
          <H3>9. Alterações e foro</H3>
          <P>
            Mudanças relevantes nestes termos serão avisadas com 30 dias de antecedência. Fica eleito o foro da comarca de São Paulo/SP, com
            aplicação da legislação brasileira.
          </P>
        </Block>

        <Block id="privacidade" title="Política de privacidade">
          <H3>Quem trata os dados</H3>
          <P>Existem dois papéis diferentes, conforme a Lei nº 13.709/2018 (LGPD):</P>
          <UL
            items={[
              <>
                <b className="font-medium text-ink">Dados da sua conta</b> (nome, e-mail, telefone, dados de pagamento e uso da plataforma):
                o Lastro é o controlador.
              </>,
              <>
                <b className="font-medium text-ink">Dados contidos nos documentos dos seus clientes</b> (notas, boletos, extratos): o seu
                escritório é o controlador e o Lastro atua como operador, tratando esses dados apenas para executar a conciliação, conforme
                suas instruções e o acordo de tratamento de dados (DPA).
              </>
            ]}
          />
          <H3>Dados que coletamos e por quê</H3>
          <Table
            head={['DADO', 'FINALIDADE', 'BASE LEGAL']}
            rows={[
              ['Nome, e-mail, telefone', 'Criar e manter a conta, suporte', 'Execução de contrato (art. 7º, V)'],
              ['Dados de faturamento', 'Cobrança e emissão de nota fiscal', 'Obrigação legal (art. 7º, II)'],
              ['Registros de acesso (IP, data, hora)', 'Segurança e guarda exigida pelo Marco Civil', 'Obrigação legal (art. 7º, II)'],
              ['Documentos fiscais enviados', 'Extração e conciliação', 'Definida pelo escritório controlador'],
              ['Métricas de uso agregadas', 'Melhorar o produto', 'Consentimento (art. 7º, I), via cookies de análise']
            ]}
          />
          <H3>Inteligência artificial</H3>
          <P>
            Os documentos são processados por modelos de linguagem de fornecedores contratados apenas para gerar a extração e a explicação
            de divergências. Os contratos com esses fornecedores proíbem o uso dos dados para treinar modelos. Decisões com baixa confiança
            sempre passam por revisão humana.
          </P>
          <H3>Compartilhamento</H3>
          <P>Compartilhamos dados apenas com suboperadores necessários ao serviço:</P>
          <Table
            head={['FORNECEDOR', 'FUNÇÃO', 'LOCAL']}
            rows={[
              ['Amazon Web Services', 'Hospedagem, banco de dados e armazenamento', 'Brasil (sa-east-1)'],
              ['Anthropic', 'Processamento por modelos de IA', 'Estados Unidos'],
              ['Provedor de pagamentos', 'Cobrança', 'Brasil']
            ]}
          />
          <P>
            A transferência internacional para processamento de IA é feita com cláusulas contratuais que garantem proteção equivalente à
            LGPD (art. 33).
          </P>
          <H3>Segurança</H3>
          <P>
            Criptografia em trânsito (TLS 1.3) e em repouso (AES-256), isolamento dos dados de cada escritório no banco de dados,
            autenticação com segundo fator, trilha de auditoria e testes de segurança periódicos.
          </P>
          <H3>Retenção</H3>
          <P>
            Dados da conta: enquanto ela estiver ativa e pelos prazos legais depois disso. Registros de acesso: 6 meses. Documentos fiscais:
            pelo prazo definido pelo escritório, por padrão 5 anos, alinhado ao prazo de guarda fiscal.
          </P>
        </Block>

        <Block id="cookies" title="Política de cookies">
          <P>
            Cookies são pequenos arquivos guardados no seu navegador. Usamos três categorias, e só as necessárias funcionam sem o seu
            consentimento.
          </P>
          <Table
            head={['CATEGORIA', 'PARA QUÊ', 'DURAÇÃO']}
            rows={[
              ['Necessários', 'Manter o login, proteger contra fraude (CSRF) e lembrar suas escolhas de cookies', 'Sessão a 12 meses'],
              ['Análise', 'Entender de forma agregada como as páginas são usadas', 'Até 12 meses'],
              ['Marketing', 'Medir o resultado de campanhas', 'Até 6 meses']
            ]}
          />
          <P>
            Você pode mudar suas escolhas a qualquer momento em "Preferências de cookies", no rodapé do site, ou apagar os cookies nas
            configurações do navegador. Recusar cookies opcionais não limita o uso da plataforma.
          </P>
        </Block>

        <Block id="lgpd" title="LGPD e seus direitos">
          <P>Como titular de dados, o art. 18 da LGPD garante a você o direito de:</P>
          <UL
            items={[
              'confirmar se tratamos seus dados e acessá-los;',
              'corrigir dados incompletos, inexatos ou desatualizados;',
              'pedir anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade;',
              'pedir a portabilidade para outro fornecedor;',
              'saber com quem compartilhamos seus dados;',
              'revogar o consentimento e ser informado das consequências de não consenti-lo;',
              'pedir revisão de decisões tomadas unicamente com base em tratamento automatizado (art. 20).'
            ]}
          />
          <H3>Como exercer</H3>
          <P>
            Envie o pedido ao nosso encarregado de dados em{' '}
            <a className="text-sap" href="mailto:privacidade@lastro.app">
              privacidade@lastro.app
            </a>
            . Respondemos em até 15 dias. Se os dados estiverem em documentos enviados por um escritório de contabilidade, encaminharemos o
            pedido a ele, que é o controlador, e daremos o suporte necessário.
          </P>
          <H3>Autoridade nacional</H3>
          <P>
            Se não ficar satisfeito com a resposta, você pode apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD) pelo
            site gov.br/anpd.
          </P>
        </Block>
      </div>
    </main>
  )
}
