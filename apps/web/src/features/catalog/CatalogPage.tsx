import { FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CoverArt } from '../../components/CoverArt';
import { useAuth } from '../../auth/AuthProvider';
import { Pager } from '../../components/Pager';
import { QueryView } from '../../components/QueryView';
import { useQuery } from '../../hooks/useQuery';
import { api } from '../../lib/api';
import { readApiError } from '../../lib/api-error';
import { PAGE_SIZE } from '../../lib/constants';
import { formatMoney } from '../../lib/format';
import { branchLabel, genreLabel, materialTypeLabel } from '../../lib/labels';
import { getPage } from '../../lib/paging';
import type { Material } from '../../lib/types';

const GENRES = [
  'TERROR',
  'ROMANTICO',
  'FANTASIA',
  'CIENCIA_FICCION',
  'POLICIACO',
  'HISTORICO',
  'AVENTURA',
  'DRAMA',
  'HUMOR',
  'NO_FICCION',
] as const;

const VIEW_MODES = ['grid', 'compact', 'list'] as const;
type CatalogView = (typeof VIEW_MODES)[number];
const VIEW_STORAGE_KEY = 'tekabiblio.catalog.view';

function isCatalogView(value: string | null): value is CatalogView {
  return value === 'grid' || value === 'compact' || value === 'list';
}

function formatRating(avg: number | null | undefined): string {
  if (avg === null || avg === undefined || Number.isNaN(Number(avg))) {
    return '—';
  }
  return Number(avg).toFixed(1);
}

export function CatalogPage() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('');
  const [minRating, setMinRating] = useState('');
  const [view, setView] = useState<CatalogView>(() => {
    if (typeof window === 'undefined') {
      return 'grid';
    }
    const stored = window.localStorage.getItem(VIEW_STORAGE_KEY);
    return isCatalogView(stored) ? stored : 'grid';
  });
  const [page, setPage] = useState(1);
  const [reviewFor, setReviewFor] = useState<string | null>(null);
  const [rating, setRating] = useState('5');
  const [reviewBody, setReviewBody] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [reservingId, setReservingId] = useState<string | null>(null);

  useEffect(() => {
    window.localStorage.setItem(VIEW_STORAGE_KEY, view);
  }, [view]);

  const materialsQuery = useQuery(
    (signal) =>
      getPage<Material>(
        '/materials',
        {
          q: query || undefined,
          genre: genre || undefined,
          minRating: minRating ? Number(minRating) : undefined,
          page,
          pageSize: PAGE_SIZE,
        },
        signal,
      ),
    [query, genre, minRating, page],
  );

  const status = materialsQuery.status;
  const materials = materialsQuery.data?.items ?? [];
  const memberId = session?.user.memberId;
  const canReserve = session?.user.role === 'socio' && Boolean(memberId);

  const reserve = async (material: Material) => {
    if (!memberId) {
      return;
    }

    setReservingId(material.id);
    setNotice(null);
    try {
      await api.post('/reservations', {
        memberId,
        materialId: material.id,
        sourceBranchId: material.homeBranchId,
        pickupBranchId: session?.user.branchId ?? material.homeBranchId,
      });
      setNotice({
        tone: 'success',
        text: t('catalog.reserved', { title: material.title }),
      });
      materialsQuery.reload();
    } catch (error) {
      setNotice({
        tone: 'error',
        text: readApiError(error) ?? t('catalog.reserveFailed'),
      });
    } finally {
      setReservingId(null);
    }
  };

  const publishReview = async (materialId: string) => {
    setSavingReview(true);
    setNotice(null);
    try {
      await api.put(`/materials/${materialId}/reviews`, {
        rating: Number(rating),
        body: reviewBody,
      });
      setNotice({ tone: 'success', text: t('catalog.reviewSaved') });
      setReviewFor(null);
      setReviewBody('');
      materialsQuery.reload();
    } catch (error) {
      setNotice({
        tone: 'error',
        text: readApiError(error) ?? t('catalog.reviewFailed'),
      });
    } finally {
      setSavingReview(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (draft === query && page === 1) {
      materialsQuery.reload();
      return;
    }

    setPage(1);
    setQuery(draft);
  };

  return (
    <section data-testid="catalog-page">
      <header className="page-header catalog-header">
        <div>
          <h2>{t('catalog.title')}</h2>
          <p>{t('catalog.subtitle')}</p>
        </div>
        <div className="view-switcher" role="group" aria-label={t('catalog.views.label')}>
          {VIEW_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              className={`view-switcher-btn${view === mode ? ' active' : ''}`}
              aria-pressed={view === mode}
              data-testid={`catalog-view-${mode}`}
              onClick={() => setView(mode)}
            >
              <span className="view-switcher-icon" aria-hidden="true">
                {mode === 'grid' ? (
                  <svg viewBox="0 0 24 24" width="16" height="16">
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                  </svg>
                ) : null}
                {mode === 'compact' ? (
                  <svg viewBox="0 0 24 24" width="16" height="16">
                    <rect x="3" y="3" width="5" height="5" rx="1" />
                    <rect x="10" y="3" width="5" height="5" rx="1" />
                    <rect x="17" y="3" width="4" height="5" rx="1" />
                    <rect x="3" y="10" width="5" height="5" rx="1" />
                    <rect x="10" y="10" width="5" height="5" rx="1" />
                    <rect x="17" y="10" width="4" height="5" rx="1" />
                    <rect x="3" y="17" width="5" height="4" rx="1" />
                    <rect x="10" y="17" width="5" height="4" rx="1" />
                    <rect x="17" y="17" width="4" height="4" rx="1" />
                  </svg>
                ) : null}
                {mode === 'list' ? (
                  <svg viewBox="0 0 24 24" width="16" height="16">
                    <rect x="3" y="5" width="18" height="3" rx="1" />
                    <rect x="3" y="11" width="18" height="3" rx="1" />
                    <rect x="3" y="17" width="18" height="3" rx="1" />
                  </svg>
                ) : null}
              </span>
              {t(`catalog.views.${mode}`)}
            </button>
          ))}
        </div>
      </header>

      <div className="card catalog-toolbar">
        <form className="inline-form catalog-filters" onSubmit={submit}>
          <label>
            {t('catalog.searchPlaceholder')}
            <input
              placeholder={t('catalog.searchPlaceholder')}
              value={draft}
              data-testid="catalog-search"
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <label>
            {t('catalog.genre')}
            <select
              value={genre}
              data-testid="catalog-genre"
              onChange={(event) => {
                setPage(1);
                setGenre(event.target.value);
              }}
            >
              <option value="">{t('catalog.genreAll')}</option>
              {GENRES.map((value) => (
                <option key={value} value={value}>
                  {genreLabel(t, value)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('catalog.rating')}
            <select
              value={minRating}
              data-testid="catalog-min-rating"
              onChange={(event) => {
                setPage(1);
                setMinRating(event.target.value);
              }}
            >
              <option value="">{t('catalog.ratingAll')}</option>
              {['5', '4', '3', '2', '1'].map((value) => (
                <option key={value} value={value}>
                  {t('catalog.ratingMin', { score: value })}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" data-testid="catalog-search-submit">
            {t('catalog.search')}
          </button>
        </form>
      </div>

      {notice ? (
        <p
          className={`alert ${notice.tone === 'error' ? 'error' : 'status'}`}
          role={notice.tone === 'error' ? 'alert' : 'status'}
          data-testid="catalog-notice"
          data-tone={notice.tone}
        >
          {notice.text}
        </p>
      ) : null}

      <QueryView
        status={status}
        error={materialsQuery.error}
        onRetry={materialsQuery.reload}
        hasData={materialsQuery.data !== null}
        isEmpty={materials.length === 0}
        empty={t('catalog.empty')}
      >
        <div className="material-grid" data-view={view} data-testid="catalog-results">
          {materials.map((material, index) => {
            const available = material.availableCopies ?? 0;
            const total = material.totalCopies ?? 0;
            const reviewCount = material.ratingCount ?? 0;
            const stockState =
              available < 1 ? 'closed' : available === 1 || (total > 0 && available / total <= 0.34)
                ? 'low'
                : 'open';
            const stockLabel =
              stockState === 'closed'
                ? t('catalog.copiesClosed')
                : stockState === 'low'
                  ? t('catalog.copiesLow')
                  : t('catalog.copiesOpen');
            return (
              <article
                key={material.id}
                className="material-card row-in"
                style={{ animationDelay: `${index * 45}ms` }}
                data-testid={`material-card-${material.id}`}
                data-genre={material.genre ?? undefined}
              >
                <div className="material-card-media">
                  <CoverArt
                    title={material.title}
                    genre={material.genre}
                    materialType={material.materialType}
                    seed={material.id}
                    size="medium"
                  />
                </div>
                <div className="material-card-body">
                  <div className="material-card-top">
                    <p className="material-card-eyebrow">
                      {material.genre ? genreLabel(t, material.genre) : t('common.notAvailable')}
                    </p>
                    <span className="material-stock" data-state={stockState}>
                      {stockLabel}
                    </span>
                  </div>
                  <h3 data-testid={`material-title-${material.id}`}>{material.title}</h3>
                  <p className="material-card-line">
                    {materialTypeLabel(t, material.materialType)}
                    <span aria-hidden="true"> · </span>
                    {branchLabel(t, material.homeBranchId)}
                    <span aria-hidden="true"> · </span>
                    {t('catalog.copiesCount', { available, total })}
                  </p>
                  <div className="material-card-footer">
                    <span className="material-price">
                      {formatMoney(material.basePrice) ?? t('common.notAvailable')}{' '}
                      <small>{t('common.currency')}</small>
                    </span>
                    <span className="material-rating" title={t('catalog.ratingHint')}>
                      <strong>{formatRating(material.ratingAvg)}</strong>
                      <span>
                        {reviewCount > 0
                          ? t('catalog.ratingCount', { count: reviewCount })
                          : t('catalog.ratingNone')}
                      </span>
                    </span>
                  </div>
                  {canReserve ? (
                    <div className="material-card-actions">
                      <button
                        type="button"
                        data-testid={`reserve-${material.id}`}
                        disabled={available < 1 || reservingId === material.id}
                        onClick={() => void reserve(material)}
                      >
                        {t('catalog.reserve')}
                      </button>
                      {material.materialType === 'LIBRO' ? (
                        <button
                          type="button"
                          className="secondary"
                          onClick={() =>
                            setReviewFor((current) => (current === material.id ? null : material.id))
                          }
                        >
                          {t('catalog.review')}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                {reviewFor === material.id ? (
                  <div className="review-panel">
                    <form
                      className="form-grid"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void publishReview(material.id);
                      }}
                    >
                      <label>
                        {t('catalog.review')}
                        <select value={rating} onChange={(event) => setRating(event.target.value)}>
                          {['1', '2', '3', '4', '5'].map((value) => (
                            <option key={value} value={value}>
                              {value}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t('catalog.reviewHint')}
                        <input
                          value={reviewBody}
                          minLength={20}
                          maxLength={500}
                          onChange={(event) => setReviewBody(event.target.value)}
                        />
                      </label>
                      <button type="submit" disabled={savingReview}>
                        {t('catalog.reviewSave')}
                      </button>
                    </form>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
        <Pager
          page={materialsQuery.data?.page ?? page}
          pageSize={materialsQuery.data?.pageSize ?? PAGE_SIZE}
          total={materialsQuery.data?.total ?? 0}
          onPage={setPage}
        />
      </QueryView>
    </section>
  );
}

