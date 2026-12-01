import {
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
import { UpsertReviewDto } from './dto/upsert-review.dto';
import { ReviewsService } from './reviews.service';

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
  constructor(private readonly assistant: AssistantService) {}

  @Post('chat')
  chat(@Body() body: ChatMessageDto) {
    return this.assistant.chat(body);
  }
}
