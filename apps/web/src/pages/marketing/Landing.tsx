import { Link } from 'react-router'
import { ForestScene } from '../../components/ForestScene'
import { RootsGraph, type GraphLink } from '../../components/RootsGraph'
import { Section } from '../../components/Section'
import { LiveBenchmark } from '../../features/bench/LiveBenchmark'
import { Calculator } from '../../features/calculator/Calculator'
import { Demo } from '../../features/demo/Demo'
import { useInView, useRevealAll } from '../../lib/useReveal'
import { Comparison, Developers, Engineering, Faq, ListGrid, LiveBoard, Pricing } from './sections'
import { useSeo } from '../../lib/seo'

const HOW = {
  left: [
    { id: 'a', title: 'NF 4471', sub: 'Hotel Aroeira / R$ 1.240,00' },
    { id: 'b', title: 'NF 4473', sub: 'Mercado Cerrado / R$ 890,00' },
    { id: 'c', title: 'NF 4472', sub: 'Laticínios Serra Azul / R$ 3.118,40' }
  ],
  right: [
    { id: 'x', title: 'Itaú 0912-3', sub: 'PIX recebido 03/11' },
    { id: 'y', title: 'Itaú 0912-3', sub: 'TED R$ 877,60 08/11' },
    { id: 'z', title: 'Itaú 0912-3', sub: 'boleto pago 07/11' }
  ],
  links: [
    { from: 'a', to: 'x', tone: 'ok' },
    { from: 'c', to: 'z', tone: 'ok' },
    { from: 'b', to: 'y', tone: 'warn' }
  ] satisfies GraphLink[]
}

const INTEGRATIONS: [string, string][] = [
  ['XML de NF-e, NFC-e e CT-e', 'SEFAZ'],
  ['NFS-e no padrão nacional', 'ABRASF'],
  ['PDF e foto de boleto ou recibo', 'OCR + IA'],
  ['Extratos OFX e CNAB 240', 'todos os bancos'],
  ['Caixa de e-mail dedicada por cliente', 'n8n'],
  ['WhatsApp do escritório', 'n8n'],
  ['API REST e webhooks', 'OpenAPI'],
  ['Servidor MCP para agentes de IA', 'MCP']
]

const SECURITY: [string, string][] = [
  ['Isolamento por escritório no banco', 'RLS'],
  ['Criptografia em trânsito e em repouso', 'TLS 1.3 / AES-256'],
  ['Infraestrutura em São Paulo', 'AWS sa-east-1'],
  ['Trilha de auditoria de cada ação', 'humana ou agente'],
  ['Seus documentos não treinam modelos', 'zero retenção'],
  ['Encarregado de dados nomeado', 'LGPD art. 41']
]

const Hero = () => {
  const words = ['Toda', 'nota', 'com']
  return (
    <section className="relative z-10 flex h-screen min-h-[680px] flex-col items-center justify-end px-6 pb-[9vh] text-center">
      <p className="eyebrow anim-up text-sun! [text-shadow:0_1px_2px_rgba(0,0,0,.8)]" style={{ animationDelay: '.3s' }}>
        Conciliação fiscal com agentes de IA
      </p>
      <h1 className="h-display mt-4.5 mb-5.5 text-[clamp(56px,10vw,148px)] leading-[.92]">
        {words.map((w, i) => (
          <span key={w} className="anim-word mr-[0.22em]" style={{ animationDelay: `${0.5 + i * 0.15}s` }}>
            {w}
          </span>
        ))}
        <span className="anim-word" style={{ animationDelay: '1s' }}>
          <em className="text-sun!">lastro.</em>
        </span>
      </h1>
      <p
        className="anim-up max-w-[600px] text-[clamp(16px,1.6vw,20px)] leading-relaxed text-[#E3EADC] [text-shadow:0_1px_2px_rgba(0,0,0,.8),0_0_18px_rgba(6,14,10,.9)]"
        style={{ animationDelay: '1.4s' }}
      >
        NF-e, boletos e extratos conciliados enquanto sua equipe dorme. De manhã, só sobra o que realmente não bateu, com a explicação
        pronta.
      </p>
      <div className="anim-up mt-7.5 flex flex-wrap justify-center gap-3" style={{ animationDelay: '1.7s' }}>
        <a href="#demo" className="btn btn-primary">
          Testar a demo agora
        </a>
        <Link to="/cadastro" className="btn">
          Criar conta grátis
        </Link>
      </div>
      <div className="anim-up mt-11 font-mono text-[11px] tracking-[.2em] text-muted" style={{ animationDelay: '2.2s' }}>
        ROLE
        <i className="mx-auto mt-2.5 block h-10 w-px [animation:drip_2s_infinite] bg-gradient-to-b from-sap to-transparent" />
      </div>
    </section>
  )
}

const HowItWorks = () => {
  const { ref, inView } = useInView<HTMLDivElement>(0.35)
  return (
    <Section
      id="raizes"
      n={1}
      eyebrow="Como funciona"
      title={
        <>
          Cada documento cria <em>raízes</em> até encontrar seu par.
        </>
      }
      sub="O agente lê a nota, procura o lançamento no extrato e liga os dois. Quando não encontra, ele explica o motivo."
      className="bg-gradient-to-b from-transparent to-bg/95 to-20% pt-[18vh]"
    >
      <div ref={ref} className="mt-14">
        <RootsGraph {...HOW} play={inView} stagger={1400} />
      </div>
    </Section>
  )
}

export const Landing = () => {
  useRevealAll()
  useSeo({
    title: 'Lastro',
    description:
      'Conciliação fiscal com agentes de IA para escritórios de contabilidade: NF-e, boletos e extratos conciliados automaticamente, com revisão humana só no que diverge.',
    path: '/'
  })
  return (
    <main>
      <ForestScene dawnAtEnd />
      <Hero />
      <HowItWorks />
      <Section
        id="demo"
        n={2}
        eyebrow="Demo ao vivo"
        title={
          <>
            Não acredite em nós. <em>Teste agora.</em>
          </>
        }
        sub="Use os arquivos de exemplo ou os seus. O mesmo motor de conciliação do produto roda aqui no navegador."
      >
        <Demo />
      </Section>
      <Section
        id="ao-vivo"
        n={3}
        eyebrow="Em produção"
        title={
          <>
            Enquanto você lê, <em>notas estão fechando.</em>
          </>
        }
        className="bg-bg/95 pt-0"
      >
        <LiveBoard />
      </Section>
      <Section
        id="calculadora"
        n={4}
        eyebrow="Calculadora"
        title={
          <>
            Quanto o seu escritório <em>deixa na mesa.</em>
          </>
        }
        sub="Ajuste com os números do seu escritório e veja horas e reais economizados por mês."
        className="bg-bg/95 pt-0"
      >
        <Calculator />
      </Section>
      <Section
        id="comparativo"
        n={5}
        eyebrow="Manual vs Lastro"
        title={
          <>
            O mesmo fechamento, <em>outro mês.</em>
          </>
        }
        className="bg-bg/95 pt-0"
      >
        <Comparison />
      </Section>
      <Section
        id="integracoes"
        n={6}
        eyebrow="Integrações"
        title={
          <>
            Do jeito que o documento <em>chegar.</em>
          </>
        }
        sub="Sem trocar o sistema contábil. O Lastro recebe, lê e devolve o resultado para onde sua equipe já trabalha."
        className="bg-bg/95 pt-0"
      >
        <ListGrid items={INTEGRATIONS} />
      </Section>
      <Section
        id="seguranca"
        n={7}
        eyebrow="Segurança e LGPD"
        title={
          <>
            Os dados dos seus clientes <em>ficam no Brasil.</em>
          </>
        }
        sub="Você é o controlador dos dados dos seus clientes. O Lastro é o operador e trata cada documento só para conciliar."
        className="bg-bg/95 pt-0"
      >
        <ListGrid items={SECURITY} />
      </Section>
      <Section
        id="engenharia"
        n={8}
        eyebrow="Engenharia aberta"
        title={
          <>
            Números medidos, <em>não prometidos.</em>
          </>
        }
        sub="Cada métrica abaixo vem de um benchmark versionado no repositório e é atualizada pelo CI a cada release."
        className="bg-bg/95 pt-0"
      >
        <Engineering />
      </Section>
      <Section
        id="desenvolvedores"
        n={9}
        eyebrow="Para desenvolvedores"
        title={
          <>
            API, fila e <em>MCP</em> desde o primeiro dia.
          </>
        }
        sub="Integre o Lastro ao seu sistema ou deixe um agente de IA consultar as conciliações direto pelo Model Context Protocol."
        className="bg-bg/95 pt-0"
      >
        <Developers />
      </Section>
      <Section
        id="precos"
        n={10}
        eyebrow="Preços"
        title={
          <>
            Cresce junto com <em>o escritório.</em>
          </>
        }
        className="bg-bg/95 pt-0"
      >
        <Pricing />
      </Section>
      <Section
        id="faq"
        n={11}
        eyebrow="Perguntas frequentes"
        title={
          <>
            Antes que você <em>pergunte.</em>
          </>
        }
        className="bg-bg/95 pt-0"
      >
        <Faq />
      </Section>
      <section className="relative z-10 bg-gradient-to-b from-bg/95 via-transparent to-transparent px-5 pt-[30vh] pb-[10vh] text-center">
        <p className="eyebrow reveal text-sun! [text-shadow:0_1px_2px_rgba(0,0,0,.7)]">
          <span className="mr-3 text-ink/70">12</span>Amanheceu
        </p>
        <h2 className="h-display reveal mx-auto mt-4 max-w-[980px] text-[clamp(48px,7vw,104px)] [text-shadow:0_2px_30px_rgba(10,8,6,.55)]">
          Feche o mês <em className="text-sun!">antes do café.</em>
        </h2>
        <p className="reveal mx-auto mt-5 max-w-[560px] text-lg text-[#F1ECE2] [text-shadow:0_1px_2px_rgba(0,0,0,.8)]">
          Enquanto você chegava aqui, o motor rodou de verdade no seu navegador. Esse é o tamanho da diferença.
        </p>
        <div className="reveal">
          <LiveBenchmark />
        </div>
        <div className="reveal mt-9 flex flex-wrap justify-center gap-3">
          <Link to="/cadastro" className="btn btn-primary">
            Criar conta grátis
          </Link>
          <a href="#demo" className="btn">
            Testar com seus arquivos
          </a>
          <a href="https://github.com/Pedroaruana/Lastro-fiscal" target="_blank" rel="noreferrer" className="btn">
            Ler o código
          </a>
        </div>
      </section>
    </main>
  )
}
