import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequestUser, UserRole } from '../auth/user-role.enum';
import { AssistantService } from './assistant.service';
import { ChatMessageDto } from './dto/chat-message.dto';
import {
  FindToolDto,
  PriceToolDto,
  RecommendToolDto,
} from './dto/recommend-tool.dto';
import { UpsertReviewDto } from './dto/upsert-review.dto';
import { LibraryRepository } from './library.repository';
import { RecommendationService } from './recommendation.service';
import { ReviewsService } from './reviews.service';
import { allLevelRules, rulesForLevel } from './membership-rules';
import { normalizeBranch, normalizeGenre } from './tool-args';

@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get('materials/:materialId/reviews')
  list(@Param('materialId') materialId: string) {
    return this.reviews.list(materialId);
  }

  @Roles(UserRole.SOCIO)
  @Put('materials/:materialId/reviews')
  upsert(
    @Param('materialId') materialId: string,
    @Body() body: UpsertReviewDto,
    @Req() req: Request & { user?: RequestUser },
  ) {
    return this.reviews.upsert(
      {
        role: req.user?.role ?? UserRole.INVITADO,
        memberId: req.user?.memberId,
      },
      materialId,
      body,
    );
  }

  @Roles(UserRole.SOCIO)
  @Delete('materials/:materialId/reviews')
  remove(
    @Param('materialId') materialId: string,
    @Req() req: Request & { user?: RequestUser },
  ) {
    return this.reviews.remove(
      {
        role: req.user?.role ?? UserRole.INVITADO,
        memberId: req.user?.memberId,
      },
      materialId,
    );
  }
}

@Controller('assistant')
export class AssistantController {
  constructor(
    private readonly assistant: AssistantService,
    private readonly recommendations: RecommendationService,
    private readonly library: LibraryRepository,
  ) {}

  @Post('chat')
  chat(
    @Body() body: ChatMessageDto,
    @Req() req: Request & { headers: { authorization?: string } },
  ) {
    return this.assistant.chat(body, req.headers.authorization);
  }

  @Post('tools/recommend')
  recommend(@Body() body: RecommendToolDto) {
    const genre = normalizeGenre(body.genre);
    if (!genre) {
      throw new BadRequestException('UNKNOWN_GENRE');
    }

    return this.recommendations.recommend({
      genre,
      query: body.query ?? '',
      branchId: normalizeBranch(body.branchId),
      availableOnly: body.availableOnly,
      limit: body.limit,
    });
  }

  @Post('tools/find')
  find(@Body() body: FindToolDto) {
    return this.recommendations.findByTitle(body.title);
  }

  @Post('tools/mine')
  async mine(@Req() req: Request & { user?: RequestUser }) {
    if (!req.user?.memberId) {
      return { member: false, loans: [] };
    }

    const loans = await this.library.myLoans(req.user.memberId);
    return { member: true, loans };
  }

  @Post('tools/rules')
  async rules(@Req() req: Request & { user?: RequestUser }) {
    const levels = allLevelRules();
    if (!req.user?.memberId) {
      return { member: false, levels };
    }

    const level = await this.library.memberLevel(req.user.memberId);
    const loans = await this.library.myLoans(req.user.memberId);
    const activeLoans = loans.filter((loan) => loan.status === 'ACTIVE').length;
    const yours = level ? rulesForLevel(level) : null;
    return {
      member: true,
      level,
      activeLoans,
      slotsLeft:
        yours === null ? null : Math.max(0, yours.loanLimit - activeLoans),
      yours,
      levels,
    };
  }

  @Post('tools/price')
  async price(
    @Body() body: PriceToolDto,
    @Req() req: Request & { user?: RequestUser },
  ) {
    const level = req.user?.memberId
      ? await this.library.memberLevel(req.user.memberId)
      : null;
    const items = await this.library.quotePrice(body.title, level);
    return { items };
  }
}
