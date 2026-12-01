import { FormEvent, Fragment, useState } from 'react';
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
  const [notice, setNotice] = useState<string | null>(null);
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
      setNotice(t('catalog.reserved', { title: material.title }));
      materialsQuery.reload();
    } catch (error) {
      setNotice(readApiError(error) ?? t('catalog.reserveFailed'));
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
      setNotice(t('catalog.reviewSaved'));
      setReviewFor(null);
      setReviewBody('');
    } catch (error) {
      setNotice(readApiError(error) ?? t('catalog.reviewFailed'));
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
    <section className="card">
      <h2>{t('catalog.title')}</h2>
      <form className="inline-form" onSubmit={submit}>
        <label>
          {t('catalog.searchPlaceholder')}
          <input
            placeholder={t('catalog.searchPlaceholder')}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
        </label>
        <label>
          {t('catalog.genre')}
          <select
            value={genre}
            onChange={(event) => {
              setPage(1);
              setGenre(event.target.value);
            }}
          >
            <option value="">{t('catalog.genreAll')}</option>
            {['TERROR', 'ROMANTICO', 'FANTASIA', 'CIENCIA_FICCION', 'POLICIACO', 'HISTORICO', 'AVENTURA', 'DRAMA', 'HUMOR', 'NO_FICCION'].map(
              (value) => (
                <option key={value} value={value}>
                  {genreLabel(t, value)}
                </option>
              ),
            )}
          </select>
        </label>
        <button type="submit">{t('catalog.search')}</button>
      </form>
      {notice ? (
        <p className="alert status" role="status">
          {notice}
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
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('catalog.table.title')}</th>
                <th>{t('catalog.table.type')}</th>
                <th>{t('catalog.table.genre')}</th>
                <th>{t('catalog.table.branch')}</th>
                <th>{t('catalog.table.price')}</th>
                <th>{t('catalog.table.copies')}</th>
                {canReserve ? <th>{t('catalog.reserve')}</th> : null}
              </tr>
            </thead>
            <tbody>
              {materials.map((material, index) => {
                const available = material.availableCopies ?? 0;
                const total = material.totalCopies ?? 0;
                return (
                  <Fragment key={material.id}>
                  <tr className="row-in" style={{ animationDelay: `${index * 45}ms` }}>
                    <td>{material.title}</td>
                    <td>{materialTypeLabel(t, material.materialType)}</td>
                    <td>{material.genre ? genreLabel(t, material.genre) : t('common.notAvailable')}</td>
                    <td>{branchLabel(t, material.homeBranchId)}</td>
                    <td>
                      {formatMoney(material.basePrice) ?? t('common.notAvailable')}{' '}
                      {t('common.currency')}
                    </td>
                    <td>
                      {t('catalog.copiesCount', {
                        available,
                        total,
                      })}
                    </td>
                    {canReserve ? (
                      <td>
                        <button
                          type="button"
                          disabled={available < 1 || reservingId === material.id}
                          onClick={() => void reserve(material)}
                        >
                          {t('catalog.reserve')}
                        </button>
                        {material.materialType === 'LIBRO' ? (
                          <button type="button" onClick={() => setReviewFor(material.id)}>
                            {t('catalog.review')}
                          </button>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                  {reviewFor === material.id ? (
                    <tr>
                      <td colSpan={canReserve ? 7 : 6}>
                        <form
                          className="inline-form"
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
                      </td>
                    </tr>
                  ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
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
