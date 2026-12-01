import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { QueryView } from '../../components/QueryView';
import { useQuery } from '../../hooks/useQuery';
import { api } from '../../lib/api';
import { branchLabel, roleLabel } from '../../lib/labels';
import type { Profile } from '../../lib/types';

export function ProfilePage() {
  const { t } = useTranslation();
  const query = useQuery(
    (signal) => api.get<Profile>('/auth/me', { signal }).then((response) => response.data),
    [],
  );
  const profile = query.data;

  return (
    <div data-testid="profile-page">
      <header className="page-header">
        <div>
          <h2>{t('profile.title')}</h2>
          <p>{t('profile.subtitle')}</p>
        </div>
      </header>
      <QueryView
        status={query.status}
        error={query.error ?? t('profile.loadError')}
        onRetry={query.reload}
        hasData={query.data !== null}
        isEmpty={!profile}
        empty={t('profile.loadError')}
      >
        {profile ? (
          <section className="card member-card">
            <div className="member-card-main">
              <p className="member-card-eyebrow">{t('profile.cardEyebrow')}</p>
              <p className="member-card-name">{branchLabel(t, profile.user.branchId)}</p>
              <div className="member-meta">
                <div>
                  <strong>{t('profile.labels.userId')}</strong>
                  <p data-testid="profile-user-id">{profile.user.userId}</p>
                </div>
                <div>
                  <strong>{t('profile.labels.role')}</strong>
                  <p>{roleLabel(t, profile.user.role)}</p>
                </div>
                <div>
                  <strong>{t('profile.labels.branch')}</strong>
                  <p>{branchLabel(t, profile.user.branchId)}</p>
                </div>
                <div>
                  <strong>{t('profile.labels.memberId')}</strong>
                  <p>{profile.user.memberId ?? t('common.notAvailable')}</p>
                </div>
              </div>
            </div>
            <div className="member-actions">
              <Link className="chip" to="/catalog" data-testid="profile-cta-catalog">
                {t('profile.ctaCatalog')}
              </Link>
              <Link className="chip" to="/my/loans" data-testid="profile-cta-loans">
                {t('profile.ctaLoans')}
              </Link>
            </div>
          </section>
        ) : null}
      </QueryView>
    </div>
  );
}
