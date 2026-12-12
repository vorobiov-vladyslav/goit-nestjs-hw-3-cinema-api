import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { ParseObjectIdPipe } from '../common/object-id';
import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CreateShowingDto } from './dto/create-showing.dto';
import { GetShowingsQueryDto } from './dto/get-showings-query.dto';
import { ShowingPageDto } from './dto/showing-page.dto';
import { CreatedShowingResponseDto, ShowingResponseDto } from './dto/showing-response.dto';
import { ShowingsService } from './showings.service';

@ApiTags('showings')
@Controller('showings')
export class ShowingsController {
  constructor(private readonly showingsService: ShowingsService) {}

  @Post()
  @ApiCreatedResponse({ type: CreatedShowingResponseDto, description: 'Сеанс створено' })
  @ApiBadRequestResponse({ type: ErrorResponseDto,
    description: 'Фільму або залу з переданим id немає; startsAt не ISO 8601 / у минулому; price не ціле додатне; id не ObjectId',
  })
  create(@Body() dto: CreateShowingDto): Promise<CreatedShowingResponseDto> {
    return this.showingsService.create(dto);
  }

  @Get()
  @ApiOkResponse({
    type: ShowingPageDto,
    description: 'Сторінка сеансів з назвами фільму й залу, total, page, limit',
  })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Некоректні filmId, date, page, limit або sort' })
  findAll(@Query() query: GetShowingsQueryDto): Promise<ShowingPageDto> {
    return this.showingsService.findAll(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: ShowingResponseDto, description: 'Знайдений сеанс' })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'id не є ObjectId формату 24 hex' })
  @ApiNotFoundResponse({ type: ErrorResponseDto, description: 'Сеансу з таким id немає' })
  findOne(@Param('id', ParseObjectIdPipe) id: string): Promise<ShowingResponseDto> {
    return this.showingsService.findOne(id);
  }
}
