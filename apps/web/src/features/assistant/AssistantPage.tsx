import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { readApiError } from '../../lib/api-error';

type AssistantReply = {
  conversationId: string;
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

type Turn = {
  role: 'user' | 'assistant';
  text: string;
  trace?: AssistantReply['trace'];
  tools?: AssistantReply['tools'];
};

export function AssistantPage() {
  const { t, i18n } = useTranslation();
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [turns, setTurns] = useState<Turn[]>([]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message) {
      return;
    }

    setDraft('');
    setTurns((current) => [...current, { role: 'user', text: message }]);
    setPending(true);
    setError(null);
    try {
      const response = await api.post<AssistantReply>(
        '/assistant/chat',
        {
          message,
          locale: i18n.language.startsWith('en') ? 'en' : 'es',
          conversationId,
        },
        { timeout: 120000 },
      );
      setConversationId(response.data.conversationId);
      setTurns((current) => [
        ...current,
        {
          role: 'assistant',
          text: response.data.answer,
          trace: response.data.trace,
          tools: response.data.tools,
        },
      ]);
    } catch (caught) {
      setError(readApiError(caught) ?? t('assistant.failed'));
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="card">
      <h2>{t('assistant.title')}</h2>
      <p className="meta">{t('assistant.hint')}</p>
      <div className="assistant-thread">
        {turns.map((turn, index) => (
          <article key={`${turn.role}-${index}`} className={turn.role === 'user' ? 'assistant-user' : ''}>
            <p className="assistant-answer">{turn.text}</p>
            {turn.trace ? (
              <details>
                <summary>{t('assistant.trace')}</summary>
                <p className="meta">
                  {turn.trace.promptVersion} · {turn.trace.source} · {turn.trace.genre ?? '-'} ·{' '}
                  {turn.trace.grounding}
                  {turn.tools && turn.tools.length > 0
                    ? ` · ${turn.tools.map((tool) => tool.name).join(', ')}`
                    : ''}
                </p>
              </details>
            ) : null}
          </article>
        ))}
      </div>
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
          {pending ? t('common.loading') : t('assistant.send')}
        </button>
      </form>
      {error ? <p className="alert status">{error}</p> : null}
    </section>
  );
}
