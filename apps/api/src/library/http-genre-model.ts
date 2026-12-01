import { Injectable } from '@nestjs/common';
import { BookGenre, isBookGenre, PROMPT_VERSION } from './book-genre';
import { parseGenreToken } from './genre-classifier';

const SYSTEM_PROMPT = [
  'You classify a library recommendation request.',
  'Reply with one token and nothing else:',
  'TERROR, ROMANTICO, FANTASIA, CIENCIA_FICCION, POLICIACO, HISTORICO, AVENTURA, DRAMA, HUMOR, NO_FICCION, or NONE.',
].join(' ');

@Injectable()
export class HttpGenreModel {
  async pickGenre(message: string): Promise<BookGenre | null> {
    const key = process.env.LLM_API_KEY;
    const baseUrl = process.env.LLM_BASE_URL;
    const model = process.env.LLM_MODEL;
    if (!key || !baseUrl || !model) {
      return null;
    }

    const response = await fetch(
      `${baseUrl.replace(/\/$/, '')}/chat/completions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: message },
          ],
        }),
        signal: AbortSignal.timeout(Number(process.env.LLM_TIMEOUT_MS ?? 8000)),
      },
    );
    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content ?? '';
    const parsed = parseGenreToken(content);
    return parsed && isBookGenre(parsed) ? parsed : null;
  }
}

export { PROMPT_VERSION };
