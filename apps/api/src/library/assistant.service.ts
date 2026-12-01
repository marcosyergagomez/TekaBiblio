import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  renderGenrePrompt,
  renderModelUnavailable,
  renderRecommendations,
  AnswerLocale,
} from './answer-renderer';
import { PROMPT_VERSION } from './book-genre';
import {
  classifyBranch,
  classifyGenre,
  wantsAvailableNow,
} from './genre-classifier';
import { HttpGenreModel } from './http-genre-model';
import { AssistantReply } from './library.types';
import { RecommendationService } from './recommendation.service';

@Injectable()
export class AssistantService {
  constructor(
    private readonly recommendations: RecommendationService,
    private readonly genreModel: HttpGenreModel,
  ) {}

  async chat(
    input: {
      message: string;
      locale?: AnswerLocale;
      conversationId?: string;
    },
    authorization?: string,
  ): Promise<AssistantReply> {
    const assistantUrl = process.env.ASSISTANT_URL?.replace(/\/$/, '');
    if (assistantUrl && authorization) {
      try {
        return await this.forward(assistantUrl, input, authorization);
      } catch {
        return this.modelUnavailable(input);
      }
    }

    const locale = input.locale ?? 'es';
    const conversationId = input.conversationId ?? randomUUID();
    const localGenre = classifyGenre(input.message);
    let genre = localGenre;
    let source: AssistantReply['trace']['source'] = localGenre
      ? 'classifier'
      : 'none';

    if (!genre) {
      try {
        genre = await this.genreModel.pickGenre(input.message);
      } catch {
        genre = null;
      }
      source = genre ? 'model' : 'none';
    }

    if (!genre) {
      return {
        conversationId,
        answer: renderGenrePrompt(locale),
        citations: [],
        tools: [],
        trace: {
          promptVersion: PROMPT_VERSION,
          grounding: 'ok',
          genre: null,
          source,
        },
      };
    }

    const books = await this.recommendations.recommend({
      genre,
      query: input.message,
      branchId: classifyBranch(input.message),
      availableOnly: wantsAvailableNow(input.message),
      limit: 3,
    });

    return {
      conversationId,
      answer: renderRecommendations(
        books,
        genre,
        locale,
        wantsAvailableNow(input.message),
      ),
      citations: books.map((book) => ({
        materialId: book.materialId,
        title: book.title,
      })),
      tools: [{ name: 'recommend_books', ok: true }],
      trace: {
        promptVersion: PROMPT_VERSION,
        grounding: 'ok',
        genre,
        source,
      },
    };
  }

  private modelUnavailable(input: {
    message: string;
    locale?: AnswerLocale;
    conversationId?: string;
  }): AssistantReply {
    const locale = input.locale ?? 'es';
    return {
      conversationId: input.conversationId ?? randomUUID(),
      answer: renderModelUnavailable(locale),
      citations: [],
      tools: [],
      trace: {
        promptVersion: PROMPT_VERSION,
        grounding: 'unavailable',
        genre: null,
        source: 'unavailable',
      },
    };
  }

  private async forward(
    assistantUrl: string,
    input: {
      message: string;
      locale?: AnswerLocale;
      conversationId?: string;
    },
    authorization: string,
  ): Promise<AssistantReply> {
    const response = await fetch(`${assistantUrl}/v1/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: input.message,
        locale: input.locale ?? 'es',
        conversationId: input.conversationId,
        authorization,
      }),
      signal: AbortSignal.timeout(120000),
    });
    if (!response.ok) {
      throw new Error(`Assistant responded ${response.status}`);
    }

    return (await response.json()) as AssistantReply;
  }
}
