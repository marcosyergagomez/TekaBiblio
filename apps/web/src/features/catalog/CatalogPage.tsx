import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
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

export function CatalogPage() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('');
  const [page, setPage] = useState(1);
  const [reviewFor, setReviewFor] = useState<string | null>(null);
  const [rating, setRating] = useState('5');
  const [reviewBody, setReviewBody] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [reservingId, setReservingId] = useState<string | null>(null);

  const materialsQuery = useQuery(
    (signal) =>
      getPage<Material>(
        '/materials',
        { q: query || undefined, genre: genre || undefined, page, pageSize: PAGE_SIZE },
        signal,
      ),
    [query, genre, page],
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
      <header className="page-header">
        <div>
          <h2>{t('catalog.title')}</h2>
          <p>{t('catalog.subtitle')}</p>
        </div>
      </header>

      <div className="card catalog-toolbar">
        <form className="inline-form" onSubmit={submit}>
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
        <div className="material-grid">
          {materials.map((material, index) => {
            const available = material.availableCopies ?? 0;
            const total = material.totalCopies ?? 0;
            return (
              <article
                key={material.id}
                className="material-card row-in"
                style={{ animationDelay: `${index * 45}ms` }}
                data-testid={`material-card-${material.id}`}
              >
                <div
                  className="material-card-stripe"
                  data-genre={material.genre ?? undefined}
                />
                <div className="material-card-body">
                  <h3 data-testid={`material-title-${material.id}`}>{material.title}</h3>
                  <div className="material-card-meta">
                    <span className="status-pill">{materialTypeLabel(t, material.materialType)}</span>
                    <span className="status-pill">
                      {material.genre ? genreLabel(t, material.genre) : t('common.notAvailable')}
                    </span>
                    <span className="status-pill">{branchLabel(t, material.homeBranchId)}</span>
                  </div>
                  <div className="material-card-stats">
                    <span>
                      {formatMoney(material.basePrice) ?? t('common.notAvailable')}{' '}
                      {t('common.currency')}
                    </span>
                    <span>{t('catalog.copiesCount', { available, total })}</span>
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
