import { FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { readApiError } from '../../lib/api-error';

type AssistantReply = {
  conversationId: string;
  answer: string;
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

export function AssistantWidget() {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [turns, setTurns] = useState<Turn[]>([]);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const thread = threadRef.current;
    if (thread) {
      thread.scrollTop = thread.scrollHeight;
    }
  }, [turns, pending, open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || pending) {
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

  const avatarSrc = `${import.meta.env.BASE_URL}bibliotecario.jpg`;

  return (
    <div className="chat-dock" data-testid="assistant-dock">
      {open ? (
        <section className="chat-panel" aria-label={t('assistant.title')} data-testid="assistant-panel">
          <header>
            <div className="chat-panel-identity">
              <img
                className="bibliotecario-avatar"
                src={avatarSrc}
                alt=""
                width={40}
                height={40}
              />
              <div>
                <strong>{t('assistant.title')}</strong>
                <p className="chat-panel-role">{t('assistant.role')}</p>
              </div>
            </div>
            <button
              type="button"
              className="chat-close"
              onClick={() => setOpen(false)}
              aria-label={t('assistant.close')}
            >
              ×
            </button>
          </header>
          <div className="assistant-thread" ref={threadRef}>
            {turns.length === 0 ? <p className="meta">{t('assistant.hint')}</p> : null}
            {turns.map((turn, index) => (
              <article
                key={`${turn.role}-${index}`}
                className={turn.role === 'user' ? 'chat-bubble user' : 'chat-bubble assistant'}
              >
                <p className="assistant-answer">{turn.text}</p>
                {turn.trace ? (
                  <details>
                    <summary>{t('assistant.trace')}</summary>
                    <p className="meta">
                      {turn.trace.source} · {turn.trace.genre ?? '-'} · {turn.trace.grounding}
                      {turn.tools && turn.tools.length > 0
                        ? ` · ${turn.tools.map((tool) => tool.name).join(', ')}`
                        : ''}
                    </p>
                  </details>
                ) : null}
              </article>
            ))}
            {pending ? (
              <p className="meta" aria-live="polite">
                <span className="typing-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>{' '}
                {t('assistant.typing')}
              </p>
            ) : null}
          </div>
          {error ? (
            <p className="alert error" role="alert">
              {error}
            </p>
          ) : null}
          <form onSubmit={(event) => void submit(event)}>
            <label className="visually-hidden" htmlFor="assistant-draft">
              {t('assistant.placeholder')}
            </label>
            <textarea
              id="assistant-draft"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t('assistant.placeholder')}
              rows={2}
              maxLength={1000}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <button type="submit" disabled={pending}>
              {t('assistant.send')}
            </button>
          </form>
        </section>
      ) : null}
      <button
        type="button"
        className="chat-launcher"
        aria-expanded={open}
        aria-label={t('assistant.launcher')}
        title={t('assistant.launcher')}
        data-testid="assistant-launcher"
        onClick={() => setOpen((value) => !value)}
      >
        <img
          className="bibliotecario-avatar"
          src={avatarSrc}
          alt=""
          width={64}
          height={64}
        />
        <span className="chat-launcher-label">{t('assistant.launcher')}</span>
      </button>
    </div>
  );
}
