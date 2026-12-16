import { Link } from 'react-router-dom';

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function CheckIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12.5 4.2 4.2L19 7" />
    </svg>
  );
}

function FlameIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3c.7 2.6 4.8 4.4 4.8 9.2A4.8 4.8 0 0 1 12 17a4.8 4.8 0 0 1-4.8-4.8c0-1.5.6-2.6 1.4-3.4.2 1.4 1 2.2 1.9 2.5C10.2 8.6 10.4 5.5 12 3Z" />
      <path d="M7.5 17.5h9M8.5 20.5h7" />
    </svg>
  );
}

function RouteIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="6" cy="18" r="2.2" />
      <circle cx="18" cy="6" r="2.2" />
      <path d="M8.2 18h4.3a3.5 3.5 0 0 0 0-7h-2a3.5 3.5 0 0 1 0-7h5.3" />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 21V6.5L12 3v18M12 9h8v12M4 21h16" />
      <path d="M7.5 9h2M7.5 12.5h2M7.5 16h2M15 12.5h2M15 16h2" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3 5 6v5.5c0 4.3 2.9 7.6 7 9.5 4.1-1.9 7-5.2 7-9.5V6l-7-3Z" />
      <path d="m9.2 12 2 2 3.8-4" />
    </svg>
  );
}

function TagIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v18M8.5 6.5h5.2a3.2 3.2 0 0 1 0 6.4H9.6a3.2 3.2 0 0 0 0 6.4h5.9" />
    </svg>
  );
}

function BoxIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
      <path d="m4.3 7.7 7.7 4.4 7.7-4.4M12 12.1V21" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s7-6.1 7-11.4A7 7 0 0 0 5 9.6C5 14.9 12 21 12 21Z" />
      <circle cx="12" cy="9.6" r="2.4" />
    </svg>
  );
}

interface BottleProps {
  id: string;
  from: string;
  to: string;
  accent: string;
  size: string;
}

function Bottle({ id, from, to, accent, size }: BottleProps) {
  return (
    <svg viewBox="0 0 160 200" className="lp-bottle-svg" role="img" aria-label={`Botija de gás de ${size}`}>
      <defs>
        <linearGradient id={`lp-bottle-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={from} />
          <stop offset="0.55" stopColor={to} />
          <stop offset="1" stopColor={from} />
        </linearGradient>
      </defs>
      <ellipse cx="80" cy="188" rx="48" ry="7" fill="rgba(22,24,23,.14)" />
      <path d="M64 38h32v18H64z" fill={accent} />
      <rect x="70" y="25" width="20" height="16" rx="4" fill={to} />
      <rect x="56" y="54" width="48" height="16" rx="6" fill={accent} />
      <rect x="46" y="68" width="68" height="116" rx="18" fill={`url(#lp-bottle-${id})`} />
      <rect x="54" y="78" width="9" height="90" rx="4.5" fill="rgba(255,255,255,.18)" />
      <rect x="46" y="112" width="68" height="38" fill="rgba(255,255,255,.94)" />
      <text x="80" y="128" textAnchor="middle" fontSize="10" fontWeight="800" letterSpacing="1.4" fill="#151816" fontFamily="Segoe UI, Inter, sans-serif">GÁS</text>
      <text x="80" y="142" textAnchor="middle" fontSize="13" fontWeight="800" fill="#e4572e" fontFamily="Segoe UI, Inter, sans-serif">{size}</text>
      <path d="M58 174c12 5 32 5 44 0" fill="none" stroke="rgba(255,255,255,.30)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const products = [
  {
    id: '6',
    size: '6 kg',
    title: 'Botija 6 kg',
    kicker: 'Compacta',
    text: 'Leve e prática para cozinhas pequenas, refeições rápidas e espaços com pouco armazenamento.',
    from: '#f7f2e8',
    to: '#ddd5c7',
    accent: '#e4572e',
    stage: 'warm',
  },
  {
    id: '12',
    size: '12 kg',
    title: 'Botija 12 kg',
    kicker: 'Familiar',
    text: 'Equilíbrio entre autonomia e peso para o dia a dia de uma casa ou de um pequeno negócio.',
    from: '#ff8b64',
    to: '#d94a22',
    accent: '#a83315',
    stage: 'flame',
  },
  {
    id: '45',
    size: '45 kg',
    title: 'Botija 45 kg',
    kicker: 'Alta capacidade',
    text: 'Pensada para cozinhas profissionais, restaurantes e operações com consumo intensivo.',
    from: '#3b423d',
    to: '#161a17',
    accent: '#0c0f0d',
    stage: 'steel',
  },
];

const roles = [
  { title: 'Cliente', tag: 'Para pedir gás', text: 'Peça a sua botija, veja o preço antes de confirmar e acompanhe a entrega até à sua porta.', href: '/entrar?role=CUSTOMER', tone: 'orange', icon: <FlameIcon /> },
  { title: 'Entregador', tag: 'Para fazer entregas', text: 'Receba pedidos reais da operação, cumpra rotas e acompanhe os seus ganhos e documentos.', href: '/entrar?role=DRIVER', tone: 'slate', icon: <RouteIcon /> },
  { title: 'Empresa', tag: 'Para gerir a operação', text: 'Controle stock, pedidos, faturação e equipas num ambiente feito para a sua empresa.', href: '/entrar?role=SUPPLIER', tone: 'sand', icon: <BuildingIcon /> },
  { title: 'Administração', tag: 'Para validar e coordenar', text: 'Aprove pedidos de conta, acompanhe a operação e audite cada decisão da plataforma.', href: '/entrar?role=ADMIN', tone: 'ink', icon: <ShieldIcon /> },
];

const commitments = [
  { icon: <TagIcon />, title: 'Preço sem surpresas', text: 'O valor é calculado pela API para o produto e o endereço antes de confirmar o pedido.' },
  { icon: <BoxIcon />, title: 'Stock verificado', text: 'A disponibilidade é consultada no momento em que está a preparar o pedido.' },
  { icon: <ShieldIcon />, title: 'Perfis aprovados', text: 'Entregadores e empresas passam por validação administrativa antes de operar.' },
  { icon: <PinIcon />, title: 'Estado em tempo real', text: 'O pedido avança com o estado real devolvido pela operação, sem simulações.' },
];

const faqs = [
  {
    question: 'Como faço um pedido de gás?',
    answer: 'Crie uma conta de cliente ou inicie sessão, escolha a botija, defina o endereço de entrega e confirme o preço apresentado antes de finalizar o pedido.',
  },
  {
    question: 'O preço é fixo?',
    answer: 'O valor é calculado pelo servidor para o produto, endereço e disponibilidade no momento do pedido. O preço final aparece sempre antes da confirmação.',
  },
  {
    question: 'Quem entrega o gás?',
    answer: 'Entregadores e empresas passam por aprovação administrativa antes de operar. Depois de confirmado, o pedido é atribuído e o seu estado é atualizado pela operação.',
  },
  {
    question: 'Como sei se a entrega está a caminho?',
    answer: 'O estado do pedido é atualizado à medida que a operação avança. Quando o entregador está em rota, o acompanhamento mostra a localização disponível.',
  },
  {
    question: 'Como registo uma empresa ou candidato-me como entregador?',
    answer: 'Abra a página de áreas, escolha o seu perfil e crie o pedido de conta. Entregadores e empresas ficam pendentes até um administrador aprovar o registo.',
  },
];

export default function HomePage() {
  return (
    <div className="landing-page">
      <section className="lp-hero">
        <span className="lp-hero-glow" aria-hidden="true" />
        <div className="lp-wrap lp-hero-grid">
          <div className="lp-hero-copy">
            <span className="lp-pill"><span className="live-dot" /> Entrega de gás em Angola</span>
            <h1>Gás quando precisa.<br /><em>Na sua porta.</em></h1>
            <p className="lp-lead">
              O Gás Expresso liga clientes, empresas e entregadores numa única operação — com preço, disponibilidade e estado do pedido confirmados pelo servidor.
            </p>
            <div className="lp-hero-actions">
              <Link to="/pedir" className="lp-btn lp-btn-primary">Pedir gás agora <ArrowIcon /></Link>
              <Link to="/acesso" className="lp-btn lp-btn-ghost">Escolher a minha área</Link>
            </div>
            <div className="lp-hero-trust" aria-label="Compromissos da plataforma">
              <div>
                <span className="lp-check"><CheckIcon /></span>
                <span><strong>Preço transparente</strong><small>Calculado antes de confirmar</small></span>
              </div>
              <div>
                <span className="lp-check"><CheckIcon /></span>
                <span><strong>Rede validada</strong><small>Entregadores e empresas aprovados</small></span>
              </div>
              <div>
                <span className="lp-check"><CheckIcon /></span>
                <span><strong>Pedido acompanhado</strong><small>Estado real até à entrega</small></span>
              </div>
            </div>
          </div>

          <div className="lp-hero-visual">
            <span className="lp-visual-glow" aria-hidden="true" />
            <div className="lp-order-card">
              <div className="lp-order-head">
                <div>
                  <span className="lp-card-kicker">Acompanhamento do pedido</span>
                  <strong>Do pedido à sua porta</strong>
                </div>
                <span className="lp-live"><span /> Em direto</span>
              </div>

              <div className="lp-route">
                <svg viewBox="0 0 440 140" className="lp-route-map" aria-hidden="true">
                  <defs>
                    <pattern id="lpDots" width="14" height="14" patternUnits="userSpaceOnUse">
                      <circle cx="2" cy="2" r="1.2" fill="#cdd5ce" />
                    </pattern>
                  </defs>
                  <rect width="440" height="140" rx="16" fill="url(#lpDots)" opacity=".75" />
                  <path d="M40 100 C 118 100, 112 34, 204 34 S 330 106, 400 42" fill="none" stroke="#e4572e" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 9" className="lp-route-line" />
                  <circle cx="40" cy="100" r="9" fill="#eaf7f0" stroke="#16845a" strokeWidth="3" />
                  <circle cx="204" cy="34" r="6.5" fill="#fff" stroke="#e4572e" strokeWidth="3" />
                  <g className="lp-route-pin">
                    <path d="M400 22c-9.5 0-17 7.6-17 17 0 12.5 17 27 17 27s17-14.5 17-27c0-9.4-7.5-17-17-17Z" fill="#e4572e" />
                    <circle cx="400" cy="39" r="5.6" fill="#fff" />
                  </g>
                </svg>
              </div>

              <ol className="lp-steps">
                <li className="done">
                  <span><CheckIcon size={11} /></span>
                  <div><strong>Pedido confirmado</strong><small>Preço e disponibilidade verificados pelo servidor</small></div>
                </li>
                <li className="active">
                  <span>2</span>
                  <div><strong>Empresa prepara a botija</strong><small>Stock reservado para a sua entrega</small></div>
                </li>
                <li>
                  <span>3</span>
                  <div><strong>Entregador a caminho</strong><small>Localização durante a operação</small></div>
                </li>
              </ol>

              <div className="lp-order-foot">
                <div><small>Formato</small><strong>Botija 12 kg</strong></div>
                <div><small>Entrega</small><strong>Endereço definido por você</strong></div>
                <span className="lp-order-chip">Mapa e API reais</span>
              </div>
            </div>

            <div className="lp-float lp-float-a">
              <span className="lp-float-icon"><CheckIcon size={14} /></span>
              <div><strong>Preço confirmado</strong><small>calculado pelo servidor</small></div>
            </div>
            <div className="lp-float lp-float-b">
              <span className="lp-float-icon flame"><FlameIcon /></span>
              <div><strong>6 · 12 · 45 kg</strong><small>formatos do catálogo</small></div>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-ribbon" aria-label="Princípios da plataforma">
        <div className="lp-wrap lp-ribbon-grid">
          <div className="lp-ribbon-item"><span className="lp-ribbon-icon"><BoxIcon /></span><div><strong>Catálogo real</strong><small>Produtos e stock das empresas</small></div></div>
          <div className="lp-ribbon-item"><span className="lp-ribbon-icon"><TagIcon /></span><div><strong>Preço pela API</strong><small>Calculado antes de confirmar</small></div></div>
          <div className="lp-ribbon-item"><span className="lp-ribbon-icon"><ShieldIcon /></span><div><strong>Perfis com permissões</strong><small>Cada área vê apenas o seu papel</small></div></div>
          <div className="lp-ribbon-item"><span className="lp-ribbon-icon"><PinIcon /></span><div><strong>Acompanhamento</strong><small>Do pedido até à entrega</small></div></div>
        </div>
      </section>

      <section className="lp-section">
        <div className="lp-wrap">
          <header className="lp-section-head-row">
            <div className="lp-section-head">
              <span className="section-kicker">Um sistema, várias áreas</span>
              <h2>Feito para cada pessoa da operação.</h2>
              <p>Escolha a sua área e entre num ambiente pensado para o que precisa de fazer.</p>
            </div>
            <Link to="/acesso" className="lp-text-link">Ver todas as áreas <ArrowIcon /></Link>
          </header>
          <div className="lp-role-grid">
            {roles.map((role) => (
              <article className={`lp-role-card${role.tone === 'ink' ? ' dark' : ''}`} key={role.title}>
                <div className="lp-role-top">
                  <span className={`lp-role-icon tone-${role.tone}`}>{role.icon}</span>
                </div>
                <span className="lp-role-tag">{role.tag}</span>
                <h3>{role.title}</h3>
                <p>{role.text}</p>
                <Link to={role.href} className="lp-role-link">Entrar na área <ArrowIcon /></Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-section lp-section-alt">
        <div className="lp-wrap">
          <header className="lp-section-head lp-center">
            <span className="section-kicker">Formatos disponíveis</span>
            <h2>Uma botija para cada necessidade.</h2>
            <p>Escolha o formato certo para a sua casa ou o seu negócio. O preço e a disponibilidade são confirmados no momento do pedido.</p>
          </header>
          <div className="lp-product-grid">
            {products.map((product) => (
              <article className={`lp-product-card lp-product-${product.id}`} key={product.id}>
                <div className={`lp-product-stage stage-${product.stage}`}>
                  <span className="lp-product-badge">{product.size}</span>
                  <Bottle id={product.id} from={product.from} to={product.to} accent={product.accent} size={product.size} />
                </div>
                <div className="lp-product-body">
                  <span className="lp-product-kicker">{product.kicker}</span>
                  <h3>{product.title}</h3>
                  <p>{product.text}</p>
                  <Link to="/pedir" className="lp-product-link">Pedir este formato <ArrowIcon /></Link>
                </div>
              </article>
            ))}
          </div>
          <p className="lp-products-note">A disponibilidade e o preço final de cada formato são confirmados pelo servidor no momento do pedido.</p>
        </div>
      </section>

      <section className="lp-section">
        <div className="lp-wrap">
          <header className="lp-section-head lp-center">
            <span className="section-kicker">Como funciona</span>
            <h2>Do pedido à porta, sem atalhos.</h2>
            <p>Três passos simples para receber gás com o preço e o estado sempre claros.</p>
          </header>
          <div className="lp-how-grid">
            <article className="lp-step-card">
              <span className="lp-step-num">01</span>
              <h3>Escolha a botija</h3>
              <p>Selecione o formato e a quantidade no catálogo real das empresas que operam na plataforma.</p>
            </article>
            <article className="lp-step-card">
              <span className="lp-step-num accent">02</span>
              <h3>Defina o endereço</h3>
              <p>Pesquise a sua localização, use o mapa ou ajuste o ponto de entrega com precisão.</p>
            </article>
            <article className="lp-step-card">
              <span className="lp-step-num">03</span>
              <h3>Confirme e acompanhe</h3>
              <p>Veja o preço calculado pelo servidor, confirme o pedido e siga a entrega até ao fim.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="lp-section lp-trust-section">
        <div className="lp-wrap lp-trust-grid">
          <div className="lp-trust-dark">
            <span className="section-kicker light">Feito para crescer em Angola</span>
            <h2>Uma rede que aproxima clientes, empresas e entregadores.</h2>
            <p>O Gás Expresso organiza a operação desde a cotação até à entrega, sem apresentar informação que não tenha sido confirmada pelo servidor.</p>
            <Link to="/pedir" className="lp-btn lp-btn-light">Começar pedido <ArrowIcon /></Link>
          </div>
          <div className="lp-trust-list">
            {commitments.map((item) => (
              <div className="lp-commit" key={item.title}>
                <span className="lp-commit-icon">{item.icon}</span>
                <div><strong>{item.title}</strong><p>{item.text}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-section lp-section-alt">
        <div className="lp-wrap lp-faq-grid">
          <div className="lp-faq-intro">
            <span className="section-kicker">Perguntas frequentes</span>
            <h2>Tudo claro antes de encomendar.</h2>
            <p>Respostas simples sobre pedidos, preços, entrega e áreas da plataforma.</p>
            <Link to="/acesso" className="lp-text-link">Conhecer as áreas <ArrowIcon /></Link>
          </div>
          <div className="lp-faq-list">
            {faqs.map((faq) => (
              <details className="lp-faq-item" key={faq.question}>
                <summary>{faq.question}</summary>
                <div className="lp-faq-answer"><p>{faq.answer}</p></div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-cta">
        <div className="lp-wrap lp-cta-inner">
          <div>
            <span className="section-kicker light">Comece agora</span>
            <h2>Pronto para encher a sua botija?</h2>
            <p>Peça em poucos passos ou escolha a área certa para si.</p>
          </div>
          <div className="lp-cta-actions">
            <Link to="/pedir" className="lp-btn lp-btn-light">Pedir gás agora <ArrowIcon /></Link>
            <Link to="/acesso" className="lp-btn lp-btn-outline-light">Ver áreas</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
