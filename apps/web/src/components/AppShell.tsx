import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { isStaffRole } from '../auth/accounts';
import { useAuth } from '../auth/AuthProvider';
import { AssistantWidget } from '../features/assistant/AssistantWidget';
import { CatalogPage } from '../features/catalog/CatalogPage';
import { MyLoansPage } from '../features/loans/MyLoansPage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { MyReservationsPage } from '../features/reservations/MyReservationsPage';
import { StaffOpsPage } from '../features/staff/StaffOpsPage';
import { StaffQueuePage } from '../features/staff/StaffQueuePage';
import { endServerSession } from '../lib/api';
import { roleLabel } from '../lib/labels';
import { BrandMark } from './BrandMark';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PageStage } from './PageStage';

function NavIcon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      {children}
    </svg>
  );
}

export function AppShell() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { session, signOut } = useAuth();
  const [navOpen, setNavOpen] = useState(false);
  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 920px)').matches : false,
  );
  const sidebarId = useId();
  const sidebarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 920px)');
    const sync = () => {
      setIsCompact(media.matches);
      if (!media.matches) {
        setNavOpen(false);
      }
    };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!navOpen || !isCompact) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNavOpen(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [navOpen, isCompact]);

  const drawerClosed = isCompact && !navOpen;

  useEffect(() => {
    const sidebar = sidebarRef.current;
    if (!sidebar) {
      return;
    }
    if (drawerClosed) {
      sidebar.setAttribute('inert', '');
    } else {
      sidebar.removeAttribute('inert');
    }
  }, [drawerClosed]);

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  const logout = async () => {
    try {
      await endServerSession();
    } catch {
      // The local session ends even when the server cannot be reached.
    }

    signOut();
    navigate('/login', { replace: true });
  };

  const staff = isStaffRole(session.user.role);

  return (
    <div className={`app-shell${navOpen ? ' nav-open' : ''}`} data-testid="app-shell">
      {navOpen && isCompact ? (
        <button
          type="button"
          className="nav-backdrop"
          aria-label={t('nav.closeMenu')}
          onClick={() => setNavOpen(false)}
        />
      ) : null}
      <aside
        ref={sidebarRef}
        id={sidebarId}
        className="sidebar"
        aria-hidden={drawerClosed || undefined}
      >
        <div className="sidebar-glow" aria-hidden="true" />
        <div className="sidebar-top">
          <div className="brand-lockup">
            <span className="brand-mark-wrap">
              <BrandMark />
            </span>
            <div>
              <h1>{t('app.name')}</h1>
              <p className="role-chip">{t('app.activeRole', { role: roleLabel(t, session.user.role) })}</p>
            </div>
          </div>
        </div>
        <nav aria-label={t('nav.primary')}>
          <NavLink to="/profile" data-testid="nav-profile" className="sidebar-link">
            <span className="sidebar-link-icon">
              <NavIcon>
                <circle cx="12" cy="8" r="3.5" />
                <path d="M5 19c1.8-3.2 4-4.8 7-4.8S17.2 15.8 19 19" />
              </NavIcon>
            </span>
            <span className="sidebar-link-label">{t('nav.profile')}</span>
          </NavLink>
          <NavLink to="/catalog" data-testid="nav-catalog" className="sidebar-link">
            <span className="sidebar-link-icon">
              <NavIcon>
                <path d="M5 5h6v14H7a2 2 0 0 1-2-2V5Z" />
                <path d="M13 5h6v12a2 2 0 0 1-2 2h-4V5Z" />
              </NavIcon>
            </span>
            <span className="sidebar-link-label">{t('nav.catalog')}</span>
          </NavLink>
          <NavLink to="/my/loans" data-testid="nav-loans" className="sidebar-link">
            <span className="sidebar-link-icon">
              <NavIcon>
                <path d="M7 4h10v16H7z" />
                <path d="M10 8h4M10 12h4M10 16h2" />
              </NavIcon>
            </span>
            <span className="sidebar-link-label">{t('nav.loans')}</span>
          </NavLink>
          <NavLink to="/my/reservations" data-testid="nav-reservations" className="sidebar-link">
            <span className="sidebar-link-icon">
              <NavIcon>
                <rect x="4" y="5" width="16" height="14" rx="2" />
                <path d="M8 3v4M16 3v4M4 10h16" />
              </NavIcon>
            </span>
            <span className="sidebar-link-label">{t('nav.reservations')}</span>
          </NavLink>
          {staff ? (
            <NavLink to="/staff" data-testid="nav-staff" className="sidebar-link">
              <span className="sidebar-link-icon">
                <NavIcon>
                  <path d="M4 19V7l8-3 8 3v12" />
                  <path d="M9 19v-6h6v6" />
                </NavIcon>
              </span>
              <span className="sidebar-link-label">{t('nav.staff')}</span>
            </NavLink>
          ) : null}
          {staff ? (
            <NavLink to="/staff/queue" data-testid="nav-queue" className="sidebar-link">
              <span className="sidebar-link-icon">
                <NavIcon>
                  <path d="M5 7h14M5 12h10M5 17h7" />
                </NavIcon>
              </span>
              <span className="sidebar-link-label">{t('nav.queue')}</span>
            </NavLink>
          ) : null}
        </nav>
        <div className="sidebar-footer">
          <LanguageSwitcher />
          <button type="button" onClick={logout} className="sidebar-logout" data-testid="logout">
            {t('auth.logout')}
          </button>
        </div>
      </aside>
      <main className="content">
        <div className="content-topbar">
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={navOpen}
            aria-controls={sidebarId}
            aria-label={navOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            data-testid="menu-toggle"
            onClick={() => setNavOpen((value) => !value)}
          >
            ☰
          </button>
          <strong>{t('app.name')}</strong>
          <LanguageSwitcher variant="icon" />
        </div>
        <PageStage>
          <Routes>
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/catalog" element={<CatalogPage />} />
            <Route path="/my/loans" element={<MyLoansPage />} />
            <Route path="/my/reservations" element={<MyReservationsPage />} />
            {staff ? <Route path="/staff" element={<StaffOpsPage />} /> : null}
            {staff ? <Route path="/staff/queue" element={<StaffQueuePage />} /> : null}
            <Route path="*" element={<Navigate to="/profile" replace />} />
          </Routes>
        </PageStage>
      </main>
      <AssistantWidget />
    </div>
  );
}
