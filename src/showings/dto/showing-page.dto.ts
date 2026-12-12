import { ApiProperty } from '@nestjs/swagger';
import { ShowingResponseDto } from './showing-response.dto';

export class ShowingPageDto {
  @ApiProperty({ type: [ShowingResponseDto] })
  items: ShowingResponseDto[];

  @ApiProperty({ example: 4, description: 'Загальна кількість сеансів після фільтрації' })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;
}
