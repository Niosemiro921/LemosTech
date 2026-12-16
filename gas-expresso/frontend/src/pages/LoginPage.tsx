import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AccountRole, clearSession, extractMessage, login, rolePath } from '../services/auth';

const roleLabels: Record<AccountRole, string> = {
  CUSTOMER: 'Cliente',
  DRIVER: 'Entregador',
  SUPPLIER: 'Empresa',
  ADMIN: 'Administração',
};

const roleRegisterSlug: Record<AccountRole, string | null> = {
  CUSTOMER: 'customer',
  DRIVER: 'driver',
  SUPPLIER: 'empresa',
  ADMIN: null,
};

function safeDestination(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null;
  if (value.startsWith('/login') || value.startsWith('/entrar')) return null;
  return value;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const requestedRole = searchParams.get('role')?.toUpperCase() as AccountRole | undefined;
  const validRequested = requestedRole && requestedRole in roleLabels ? requestedRole : undefined;
  const [role, setRole] = useState<AccountRole>(validRequested ?? 'CUSTOMER');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (phone.replace(/\D/g, '').length < 6 || password.length < 8) {
      setError('Introduza um telefone válido e uma palavra-passe com pelo menos 8 caracteres.');
      return;
    }
    setSubmitting(true);
    try {
      const session = await login({ phone, password, role });
      if (session.user.role !== role) {
        clearSession();
        setError(`Esta conta pertence à área de ${roleLabels[session.user.role].toLowerCase()}. Escolha o perfil correto.`);
        return;
      }
      const fromState = (location.state as { from?: unknown } | null)?.from;
      const destination = safeDestination(fromState as string | undefined)
        ?? safeDestination(searchParams.get('destino'))
        ?? rolePath(role);
      navigate(session.user.status === 'ACTIVE' ? destination : '/estado-candidatura', { replace: true });
    } catch (cause) {
      setError(extractMessage(cause, 'Não foi possível iniciar sessão.'));
    } finally {
      setSubmitting(false);
    }
  }

  const publicRoles: AccountRole[] = ['CUSTOMER', 'DRIVER', 'SUPPLIER'];
  const visibleRoles = validRequested === 'ADMIN' ? (['ADMIN', ...publicRoles] as AccountRole[]) : publicRoles;
  const registerTarget = roleRegisterSlug[role];

  return (
    <div className="login-screen">
      <aside className="login-aside">
        <Link to="/" className="login-brand" aria-label="Gás Expresso — página inicial">
          <span className="login-brand-mark">GE</span>
          <span className="login-brand-copy">
            <strong>GÁS EXPRESSO</strong>
            <small>ENTREGA DE GÁS · ANGOLA</small>
          </span>
        </Link>

        <div className="login-pitch">
          <span className="login-eyebrow"><span className="live-dot" /> Operação de entrega de gás</span>
          <h1>Gás quando precisa.<br /><span>Na sua porta.</span></h1>
          <ul className="login-benefits">
            <li><span>✓</span> Preço, stock e estado do pedido confirmados pelo servidor</li>
            <li><span>✓</span> Acompanhe a entrega do pedido em tempo real</li>
            <li><span>✓</span> Áreas próprias para clientes, entregadores e empresas</li>
          </ul>
        </div>

        <p className="login-aside-foot">© 2026 Gás Expresso · Todos os direitos reservados</p>
      </aside>

      <main className="login-main">
        <div className="login-card">
          <header className="login-head">
            <h2>Iniciar sessão</h2>
            <p>Escolha o seu perfil e introduza as credenciais da sua conta.</p>
          </header>

          <div className="login-field">
            <span className="login-label" id="login-role-label">Perfil</span>
            <div className="login-role-tabs" role="group" aria-labelledby="login-role-label">
              {visibleRoles.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`login-role-tab${role === item ? ' active' : ''}`}
                  aria-pressed={role === item}
                  onClick={() => { setRole(item); setError(''); }}
                >
                  {roleLabels[item]}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="login-field">
              <label htmlFor="login-phone">Telefone</label>
              <input
                id="login-phone"
                className="login-input"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+244 9XX XXX XXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Palavra-passe</label>
              <input
                id="login-password"
                className="login-input"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && <div className="login-error" role="alert">{error}</div>}

            <button className="login-submit" type="submit" disabled={submitting}>
              {submitting ? 'A entrar…' : 'Entrar'}
            </button>
          </form>

          <div className="login-alt">
            {registerTarget ? (
              <p>
                Não tem conta?{' '}
                <Link to={`/registar/${registerTarget}`}>Criar conta como {roleLabels[role]}</Link>
              </p>
            ) : (
              <p>O acesso de administração é restrito à equipa.</p>
            )}
            <p className="login-back"><Link to="/acesso">← Voltar a escolher perfil</Link></p>
          </div>
        </div>

        <p className="login-main-foot">Gás Expresso · Angola</p>
      </main>
    </div>
  );
}
