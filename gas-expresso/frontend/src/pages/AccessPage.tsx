import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

type AreaTone = 'orange' | 'sand' | 'slate' | 'ink';

interface AreaProfile {
  key: string;
  number: string;
  title: string;
  kicker: string;
  description: string;
  tags: string[];
  tone: AreaTone;
  login: string;
  loginLabel: string;
  register: string | null;
  registerLabel: string | null;
  icon: 'flame' | 'route' | 'building' | 'shield';
}

const profiles: AreaProfile[] = [
  {
    key: 'cliente',
    number: '01',
    title: 'Cliente',
    kicker: 'Para quem precisa de gás',
    description: 'Peça a sua botija, veja o preço antes de confirmar, acompanhe a entrega e consulte os seus pedidos.',
    tags: ['Pedir gás', 'Acompanhar entrega', 'Endereços'],
    tone: 'orange',
    login: '/entrar?role=CUSTOMER',
    loginLabel: 'Entrar como cliente',
    register: '/registar/customer',
    registerLabel: 'Criar conta de cliente',
    icon: 'flame',
  },
  {
    key: 'entregador',
    number: '02',
    title: 'Entregador',
    kicker: 'Para quem faz a entrega',
    description: 'Candidate-se à rede, receba pedidos reais da operação e acompanhe os seus ganhos e documentos.',
    tags: ['Pedidos em rota', 'Ganhos', 'Documentos'],
    tone: 'slate',
    login: '/entrar?role=DRIVER',
    loginLabel: 'Entrar como entregador',
    register: '/registar/driver',
    registerLabel: 'Candidatar-me como entregador',
    icon: 'route',
  },
  {
    key: 'empresa',
    number: '03',
    title: 'Empresa',
    kicker: 'Para quem gere a operação',
    description: 'Registe a sua empresa parceira e, depois de aprovada, controle stock, pedidos, faturação e equipas.',
    tags: ['Stock e pedidos', 'Faturação', 'Equipas'],
    tone: 'sand',
    login: '/entrar?role=SUPPLIER',
    loginLabel: 'Entrar como empresa',
    register: '/registar/empresa',
    registerLabel: 'Registar empresa',
    icon: 'building',
  },
  {
    key: 'admin',
    number: '04',
    title: 'Administração',
    kicker: 'Para quem valida e coordena',
    description: 'Aprove pedidos de conta, acompanhe a operação, resolva dispatch e consulte a auditoria da plataforma.',
    tags: ['Aprovações', 'Operação', 'Auditoria'],
    tone: 'ink',
    login: '/entrar?role=ADMIN',
    loginLabel: 'Abrir administração',
    register: null,
    registerLabel: null,
    icon: 'shield',
  },
];

function AreaIcon({ name }: { name: AreaProfile['icon'] }) {
  if (name === 'flame') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3c.7 2.6 4.8 4.4 4.8 9.2A4.8 4.8 0 0 1 12 17a4.8 4.8 0 0 1-4.8-4.8c0-1.5.6-2.6 1.4-3.4.2 1.4 1 2.2 1.9 2.5C10.2 8.6 10.4 5.5 12 3Z" />
        <path d="M7.5 17.5h9M8.5 20.5h7" />
      </svg>
    );
  }
  if (name === 'route') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="6" cy="18" r="2.2" />
        <circle cx="18" cy="6" r="2.2" />
        <path d="M8.2 18h4.3a3.5 3.5 0 0 0 0-7h-2a3.5 3.5 0 0 1 0-7h5.3" />
      </svg>
    );
  }
  if (name === 'building') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 21V6.5L12 3v18M12 9h8v12M4 21h16" />
        <path d="M7.5 9h2M7.5 12.5h2M7.5 16h2M15 12.5h2M15 16h2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3 5 6v5.5c0 4.3 2.9 7.6 7 9.5 4.1-1.9 7-5.2 7-9.5V6l-7-3Z" />
      <path d="m9.2 12 2 2 3.8-4" />
    </svg>
  );
}

export default function AccessPage() {
  const target = useLocation().hash.replace('#', '');

  useEffect(() => {
    if (!target) return;
    const timer = window.setTimeout(() => {
      const element = document.getElementById(target);
      if (!element) return;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      element.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [target]);

  return (
    <div className="areas-screen">
      <aside className="areas-aside">
        <Link to="/" className="login-brand" aria-label="Gás Expresso — página inicial">
          <span className="login-brand-mark">GE</span>
          <span className="login-brand-copy">
            <strong>GÁS EXPRESSO</strong>
            <small>ENTREGA DE GÁS · ANGOLA</small>
          </span>
        </Link>

        <div className="areas-aside-copy">
          <span className="login-eyebrow"><span className="live-dot" /> Áreas da plataforma</span>
          <h1>Um só sistema.<br /><span>Quatro áreas próprias.</span></h1>
          <p>Cada perfil entra num ambiente com as ferramentas e permissões certas para o seu papel na operação.</p>
          <ul className="areas-aside-points">
            <li><span>✓</span> Acesso separado para clientes, entregadores, empresas e administração</li>
            <li><span>✓</span> Entregadores e empresas só operam depois de aprovados</li>
            <li><span>✓</span> Preço, stock e estado do pedido confirmados pelo servidor</li>
          </ul>
        </div>

        <p className="login-aside-foot">© 2026 Gás Expresso · Todos os direitos reservados</p>
      </aside>

      <main className="areas-main">
        <div className="areas-inner">
          <header className="areas-head">
            <div>
              <span className="section-kicker">Escolher perfil</span>
              <h2>Quem é você?</h2>
              <p>Selecione a sua área para iniciar sessão ou criar conta.</p>
            </div>
            <Link to="/" className="areas-home-link">← Voltar ao site</Link>
          </header>

          <section className="areas-grid" aria-label="Perfis da plataforma">
            {profiles.map((profile) => (
              <article id={profile.key} className={`area-card tone-${profile.tone}${target === profile.key ? ' is-target' : ''}`} key={profile.key}>
                <div className="area-card-top">
                  <span className="area-card-icon"><AreaIcon name={profile.icon} /></span>
                  <span className="area-card-number">{profile.number}</span>
                </div>
                <span className="area-card-kicker">{profile.kicker}</span>
                <h3>{profile.title}</h3>
                <p className="area-card-desc">{profile.description}</p>
                <ul className="area-card-tags">
                  {profile.tags.map((tag) => <li key={tag}>{tag}</li>)}
                </ul>
                <div className="area-card-actions">
                  <Link to={profile.login} className="area-btn primary">
                    {profile.loginLabel} <span aria-hidden="true">→</span>
                  </Link>
                  {profile.register ? (
                    <Link to={profile.register} className="area-btn ghost">{profile.registerLabel}</Link>
                  ) : (
                    <span className="area-restricted">Acesso restrito · sem registo público</span>
                  )}
                </div>
              </article>
            ))}
          </section>

          <div className="areas-footnote">
            <span className="areas-footnote-icon" aria-hidden="true">i</span>
            <p>Os pedidos de conta de <strong>Entregador</strong> e <strong>Empresa</strong> ficam pendentes até serem aprovados por um administrador.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
