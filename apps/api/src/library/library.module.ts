import { Module } from '@nestjs/common';
import { AssistantService } from './assistant.service';
import { HttpGenreModel } from './http-genre-model';
import { AssistantController, ReviewsController } from './library.controller';
import { LibraryRepository } from './library.repository';
import { RecommendationService } from './recommendation.service';
import { ReviewsService } from './reviews.service';

@Module({
  controllers: [ReviewsController, AssistantController],
  providers: [
    LibraryRepository,
    ReviewsService,
    RecommendationService,
    HttpGenreModel,
    AssistantService,
  ],
})
export class LibraryModule {}
