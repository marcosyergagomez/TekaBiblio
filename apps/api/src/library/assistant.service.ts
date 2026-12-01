import { Injectable } from '@nestjs/common';
import {
  renderGenrePrompt,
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

  async chat(input: {
    message: string;
    locale?: AnswerLocale;
  }): Promise<AssistantReply> {
    const locale = input.locale ?? 'es';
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
}
