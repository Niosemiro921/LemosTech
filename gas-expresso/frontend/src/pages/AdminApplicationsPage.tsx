import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { decideAdminApplication, fetchAdminApplications, type AdminApplication } from '../services/admin';
import { extractMessage } from '../services/auth';

type DecisionAction = 'approve' | 'reject' | 'request-documents';

interface PendingDecision {
  application: AdminApplication;
  action: DecisionAction;
  reason: string;
}

const roleLabel: Record<string, string> = { DRIVER: 'Entregador', SUPPLIER: 'Empresa' };

const statusLabel: Record<string, string> = {
  PENDING_REVIEW: 'Em análise',
  DOCUMENTS_REQUIRED: 'Documentos necessários',
  ACTIVE: 'Aprovada',
  REJECTED: 'Rejeitada',
  SUSPENDED: 'Suspensa',
};

const statusTone: Record<string, string> = {
  PENDING_REVIEW: 'warning',
  DOCUMENTS_REQUIRED: 'warning',
  ACTIVE: 'success',
  REJECTED: 'danger',
  SUSPENDED: 'danger',
};

const reviewableStatuses = ['PENDING_REVIEW', 'DOCUMENTS_REQUIRED'];

const decisionCopy: Record<DecisionAction, { title: string; confirm: string; placeholder: string; required: boolean }> = {
  approve: {
    title: 'Aprovar candidatura',
    confirm: 'Confirmar aprovação',
    placeholder: 'Nota interna opcional para o registo de auditoria.',
    required: false,
  },
  reject: {
    title: 'Rejeitar candidatura',
    confirm: 'Confirmar rejeição',
    placeholder: 'Explique o motivo da rejeição (obrigatório).',
    required: true,
  },
  'request-documents': {
    title: 'Pedir documentos',
    confirm: 'Enviar pedido',
    placeholder: 'Indique os documentos ou informações necessários (obrigatório).',
    required: true,
  },
};

function applicantDetails(application: AdminApplication): string {
  const profile = application.profile;
  const parts = application.role === 'DRIVER'
    ? [profile.documentNumber, profile.vehicleType]
    : [profile.nif, profile.responsibleName];
  return parts.filter(Boolean).join(' · ') || 'Sem detalhes adicionais';
}

function applicantName(application: AdminApplication): string {
  return application.profile.fullName ?? application.profile.tradeName ?? application.profile.legalName ?? 'Candidato';
}

export default function AdminApplicationsPage() {
  const [items, setItems] = useState<AdminApplication[]>([]);
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [decision, setDecision] = useState<PendingDecision | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await fetchAdminApplications(role || undefined, status || undefined));
      setError('');
    } catch (cause) {
      setError(extractMessage(cause, 'Não foi possível carregar os pedidos de conta.'));
    } finally {
      setLoading(false);
    }
  }, [role, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => ({
    drivers: items.filter((item) => item.role === 'DRIVER').length,
    suppliers: items.filter((item) => item.role === 'SUPPLIER').length,
  }), [items]);

  function askDecision(application: AdminApplication, action: DecisionAction) {
    setNotice('');
    setError('');
    setDecision({ application, action, reason: '' });
  }

  async function confirmDecision() {
    if (!decision) return;
    const copy = decisionCopy[decision.action];
    const reason = decision.reason.trim();
    if (copy.required && reason.length < 3) {
      setError('Indique uma justificação com pelo menos 3 caracteres.');
      return;
    }
    setBusy(decision.application.id + decision.action);
    setError('');
    try {
      await decideAdminApplication(decision.application.id, decision.action, reason || undefined);
      const { application, action } = decision;
      setDecision(null);
      setNotice(action === 'approve'
        ? `${applicantName(application)} aprovado. O utilizador já pode iniciar sessão.`
        : action === 'reject'
          ? `${applicantName(application)} foi rejeitado e notificado.`
          : `Pedido de documentos enviado para ${applicantName(application)}.`);
      await load();
    } catch (cause) {
      setError(extractMessage(cause, 'Não foi possível registar a decisão. Tente novamente.'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="page workspace-page admin-page">
      <div className="workspace-heading">
        <div>
          <span className="section-kicker">Backoffice / Aprovações</span>
          <h1>Pedidos de criação de conta.</h1>
          <p>Entregadores e empresas só ficam operacionais depois de aprovados. Analise cada pedido e aceite ou recuse.</p>
        </div>
        <div className="admin-actions-row">
          <Link to="/admin/email" className="secondary-btn">Enviar email</Link>
          <Link to="/admin" className="secondary-btn">Dashboard</Link>
        </div>
      </div>

      <div className="filter-bar admin-filter-bar">
        <select className="input" aria-label="Filtrar por perfil" value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="">Todos os perfis</option>
          <option value="DRIVER">Entregadores</option>
          <option value="SUPPLIER">Empresas</option>
        </select>
        <select className="input" aria-label="Filtrar por estado" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Pendentes (em análise e documentos)</option>
          <option value="PENDING_REVIEW">Em análise</option>
          <option value="DOCUMENTS_REQUIRED">Documentos necessários</option>
          <option value="ACTIVE">Aprovadas</option>
          <option value="REJECTED">Rejeitadas</option>
          <option value="SUSPENDED">Suspensas</option>
        </select>
        <button className="secondary-btn" onClick={() => void load()} disabled={loading}>Atualizar</button>
        <span className="admin-applications-count">{items.length} pedido{items.length === 1 ? '' : 's'} · {counts.drivers} entregador{counts.drivers === 1 ? '' : 'es'} · {counts.suppliers} empresa{counts.suppliers === 1 ? '' : 's'}</span>
      </div>

      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="admin-notice" role="status">{notice}</div>}

      {decision && (
        <section className="admin-decision-panel" aria-label={decisionCopy[decision.action].title}>
          <div className="admin-decision-head">
            <div>
              <span className="section-kicker">{decisionCopy[decision.action].title}</span>
              <h2>{applicantName(decision.application)}</h2>
              <p>
                {roleLabel[decision.application.role] ?? decision.application.role} · {decision.application.phone}
                {decision.application.role === 'SUPPLIER' && decision.application.profile.nif ? ` · NIF ${decision.application.profile.nif}` : ''}
                {decision.application.role === 'DRIVER' && decision.application.profile.documentNumber ? ` · BI ${decision.application.profile.documentNumber}` : ''}
              </p>
            </div>
            <button type="button" className="tiny-btn" onClick={() => setDecision(null)} disabled={!!busy}>Fechar</button>
          </div>
          <label htmlFor="decision-reason">Justificação / nota</label>
          <textarea
            id="decision-reason"
            className="input admin-decision-reason"
            rows={3}
            maxLength={500}
            value={decision.reason}
            placeholder={decisionCopy[decision.action].placeholder}
            onChange={(event) => setDecision({ ...decision, reason: event.target.value })}
          />
          <div className="admin-decision-actions">
            <button type="button" className="secondary-btn" onClick={() => setDecision(null)} disabled={!!busy}>Cancelar</button>
            <button
              type="button"
              className={`primary-btn${decision.action === 'reject' ? ' danger-fill' : ''}`}
              onClick={() => void confirmDecision()}
              disabled={!!busy}
            >
              {busy ? 'A guardar…' : decisionCopy[decision.action].confirm}
            </button>
          </div>
        </section>
      )}

      {loading ? (
        <div className="loading-panel">A carregar pedidos de conta…</div>
      ) : (
        <section className="workspace-panel">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Perfil</th>
                  <th>Candidato</th>
                  <th>Contacto</th>
                  <th>Estado</th>
                  <th>Recebido</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {items.length ? items.map((item) => {
                  const canReview = reviewableStatuses.includes(item.status);
                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{roleLabel[item.role] ?? item.role}</strong>
                        <small className="table-sub">{item.id}</small>
                      </td>
                      <td>
                        <strong>{applicantName(item)}</strong>
                        <small className="table-sub">{applicantDetails(item)}</small>
                      </td>
                      <td>
                        {item.phone}
                        <small className="table-sub">{item.email ?? 'Sem email'}</small>
                      </td>
                      <td>
                        <span className={`status-pill ${statusTone[item.status] ?? ''}`}>{statusLabel[item.status] ?? item.status}</span>
                        {item.reviewNote && <small className="table-sub">{item.reviewNote}</small>}
                      </td>
                      <td>{new Date(item.createdAt).toLocaleString('pt-AO')}</td>
                      <td>
                        {canReview ? (
                          <div className="inline-actions">
                            <button className="tiny-btn success-btn" disabled={!!busy} onClick={() => askDecision(item, 'approve')}>Aprovar</button>
                            {item.status !== 'DOCUMENTS_REQUIRED' && (
                              <button className="tiny-btn" disabled={!!busy} onClick={() => askDecision(item, 'request-documents')}>Pedir docs</button>
                            )}
                            <button className="tiny-btn danger-btn" disabled={!!busy} onClick={() => askDecision(item, 'reject')}>Rejeitar</button>
                          </div>
                        ) : (
                          <span className="admin-applications-resolved">Sem ações pendentes</span>
                        )}
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={6}>
                      <div className="empty-state compact">
                        <h3>Nenhum pedido para estes filtros</h3>
                        <p>Quando um cliente cria conta como entregador ou empresa, o pedido aparece aqui para aprovação.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
