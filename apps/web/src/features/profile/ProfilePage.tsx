import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { QueryView } from '../../components/QueryView';
import { useQuery } from '../../hooks/useQuery';
import { api } from '../../lib/api';
import { PAGE_SIZE } from '../../lib/constants';
import { branchLabel, roleLabel } from '../../lib/labels';
import { getPage } from '../../lib/paging';
import type { Loan, Profile, Reservation } from '../../lib/types';

const profileBannerSrc = `${import.meta.env.BASE_URL}profile-banner.jpg`;

export function ProfilePage() {
  const { t } = useTranslation();
  const query = useQuery(
    (signal) => api.get<Profile>('/auth/me', { signal }).then((response) => response.data),
    [],
  );
  const loansQuery = useQuery(
    (signal) => getPage<Loan>('/loans', { page: 1, pageSize: PAGE_SIZE }, signal),
    [],
  );
  const reservationsQuery = useQuery(
    (signal) => getPage<Reservation>('/reservations', { page: 1, pageSize: PAGE_SIZE }, signal),
    [],
  );
  const profile = query.data;
  const loanTotal = loansQuery.data?.total;
  const reservationTotal = reservationsQuery.data?.total;

  return (
    <div data-testid="profile-page" className="stack">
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
          <>
            <section className="profile-banner" aria-hidden="true">
              <img
                className="profile-banner-image"
                src={profileBannerSrc}
                alt=""
                decoding="async"
              />
              <div className="profile-banner-copy">
                <p className="member-card-eyebrow">{t('profile.bannerEyebrow')}</p>
                <p className="profile-banner-title">{t('profile.bannerTitle')}</p>
                <p className="profile-banner-text">{t('profile.bannerText')}</p>
              </div>
            </section>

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

            <section className="profile-shortcuts" aria-label={t('profile.shortcutsLabel')}>
              <Link className="profile-shortcut" to="/catalog">
                <span className="profile-shortcut-kicker">{t('nav.catalog')}</span>
                <strong>{t('profile.shortcutCatalogTitle')}</strong>
                <p>{t('profile.shortcutCatalogText')}</p>
              </Link>
              <Link className="profile-shortcut" to="/my/loans">
                <span className="profile-shortcut-kicker">{t('nav.loans')}</span>
                <strong>
                  {loanTotal === undefined
                    ? t('profile.shortcutLoansTitle')
                    : t('profile.shortcutLoansCount', { count: loanTotal })}
                </strong>
                <p>{t('profile.shortcutLoansText')}</p>
              </Link>
              <Link className="profile-shortcut" to="/my/reservations">
                <span className="profile-shortcut-kicker">{t('nav.reservations')}</span>
                <strong>
                  {reservationTotal === undefined
                    ? t('profile.shortcutReservationsTitle')
                    : t('profile.shortcutReservationsCount', { count: reservationTotal })}
                </strong>
                <p>{t('profile.shortcutReservationsText')}</p>
              </Link>
            </section>
          </>
        ) : null}
      </QueryView>
    </div>
  );
}
