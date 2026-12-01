import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { readApiError } from '../../lib/api-error';

type AssistantReply = {
  answer: string;
  citations: Array<{ materialId: string; title: string }>;
  tools: Array<{ name: string; ok: boolean }>;
  trace: {
    promptVersion: string;
    grounding: string;
    genre: string | null;
    source: string;
  };
};

export function AssistantPage() {
  const { t, i18n } = useTranslation();
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<AssistantReply | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message) {
      return;
    }

    setPending(true);
    setError(null);
    try {
      const response = await api.post<AssistantReply>('/assistant/chat', {
        message,
        locale: i18n.language.startsWith('en') ? 'en' : 'es',
      });
      setReply(response.data);
    } catch (caught) {
      setReply(null);
      setError(readApiError(caught) ?? t('assistant.failed'));
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="card">
      <h2>{t('assistant.title')}</h2>
      <p className="meta">{t('assistant.hint')}</p>
      <form className="inline-form" onSubmit={(event) => void submit(event)}>
        <label>
          {t('assistant.placeholder')}
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('assistant.placeholder')}
            rows={3}
            maxLength={1000}
          />
        </label>
        <button type="submit" disabled={pending}>
          {t('assistant.send')}
        </button>
      </form>
      {error ? <p className="alert status">{error}</p> : null}
      {reply ? (
        <>
          <p className="assistant-answer">{reply.answer}</p>
          <details>
            <summary>{t('assistant.trace')}</summary>
            <p className="meta">
              {reply.trace.promptVersion} · {reply.trace.source} · {reply.trace.genre ?? '-'} ·{' '}
              {reply.trace.grounding}
              {reply.tools.length > 0 ? ` · ${reply.tools.map((tool) => tool.name).join(', ')}` : ''}
            </p>
          </details>
        </>
      ) : null}
    </section>
  );
}
