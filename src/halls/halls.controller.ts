import { ErrorResponseDto } from '../common/dto/error-response.dto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ParseObjectIdPipe } from '../common/object-id';
import { CreateHallDto } from './dto/create-hall.dto';
import { HallResponseDto, HallWithSeatsResponseDto } from './dto/hall-response.dto';
import { HallsService } from './halls.service';

@ApiTags('halls')
@Controller('halls')
export class HallsController {
  constructor(private readonly hallsService: HallsService) {}

  @Post()
  @ApiCreatedResponse({ type: HallResponseDto, description: 'Зал створено' })
  @ApiBadRequestResponse({ type: ErrorResponseDto,
    description: 'Поле відсутнє, має неправильний тип або число не є цілим додатним',
  })
  @ApiConflictResponse({ type: ErrorResponseDto, description: 'Зал з такою назвою вже існує' })
  create(@Body() dto: CreateHallDto): Promise<HallResponseDto> {
    return this.hallsService.create(dto);
  }

  @Get()
  @ApiOkResponse({ type: HallResponseDto, isArray: true, description: 'Масив усіх залів' })
  findAll(): Promise<HallResponseDto[]> {
    return this.hallsService.findAll();
  }

  @Get(':id')
  @ApiOkResponse({
    type: HallWithSeatsResponseDto,
    description: 'Зал разом із переліком усіх його місць',
  })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'id не є ObjectId формату 24 hex' })
  @ApiNotFoundResponse({ type: ErrorResponseDto, description: 'Залу з таким id немає' })
  findOne(@Param('id', ParseObjectIdPipe) id: string): Promise<HallWithSeatsResponseDto> {
    return this.hallsService.findOneWithSeats(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Зал видалено' })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'id не є ObjectId формату 24 hex' })
  @ApiNotFoundResponse({ type: ErrorResponseDto, description: 'Залу з таким id немає' })
  @ApiConflictResponse({ type: ErrorResponseDto, description: 'На зал посилається хоча б один сеанс' })
  remove(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.hallsService.remove(id);
  }
}
