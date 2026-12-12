import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { Repository } from 'typeorm';
import { isDatabaseError } from '../common/database-error';
import { FilmsService } from '../films/films.service';
import { HallsService } from '../halls/halls.service';
import { CreateShowingDto } from './dto/create-showing.dto';
import { GetShowingsQueryDto } from './dto/get-showings-query.dto';
import { ShowingPageDto } from './dto/showing-page.dto';
import { Showing, ShowingView } from './entities/showing.entity';

@Injectable()
export class ShowingsService {
  constructor(
    @InjectRepository(Showing) private readonly showings: Repository<Showing>,
    private readonly filmsService: FilmsService,
    private readonly hallsService: HallsService,
  ) {}

  async create(dto: CreateShowingDto): Promise<Showing> {
    if (!(await this.filmsService.findById(dto.filmId))) {
      throw new BadRequestException(`Film with id "${dto.filmId}" not found`);
    }
    if (!(await this.hallsService.findById(dto.hallId))) {
      throw new BadRequestException(`Hall with id "${dto.hallId}" not found`);
    }
    try {
      return await this.showings.save(this.showings.create({ ...dto, startsAt: new Date(dto.startsAt) }));
    } catch (error) {
      if (isDatabaseError(error, '23503')) throw new BadRequestException('Film or hall no longer exists');
      throw error;
    }
  }

  async findAll(query: GetShowingsQueryDto): Promise<ShowingPageDto> {
    const { page = 1, limit = 20, sort = 'asc' } = query;
    const builder = this.showings.createQueryBuilder('showing')
      .innerJoinAndSelect('showing.film', 'film')
      .innerJoinAndSelect('showing.hall', 'hall');

    if (query.filmId) {
      // HW1 returned an empty list for an unknown (including malformed) film id.
      if (isUUID(query.filmId)) builder.andWhere('showing.filmId = :filmId', { filmId: query.filmId });
      else builder.andWhere('1 = 0');
    }
    if (query.date) {
      const start = new Date(`${query.date}T00:00:00.000Z`);
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      builder.andWhere('showing.startsAt >= :start AND showing.startsAt < :end', { start, end });
    }
    const [showings, total] = await builder
      .orderBy('showing.startsAt', sort === 'asc' ? 'ASC' : 'DESC')
      .addOrderBy('showing.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { items: showings.map((showing) => this.toView(showing)), total, page, limit };
  }

  async findOne(id: string): Promise<ShowingView> {
    return this.toView(await this.findEntity(id));
  }

  async findEntity(id: string): Promise<Showing> {
    const showing = isUUID(id)
      ? await this.showings.findOne({ where: { id }, relations: { film: true, hall: true } })
      : null;
    if (!showing) throw new NotFoundException(`Showing with id "${id}" not found`);
    return showing;
  }

  private toView(showing: Showing): ShowingView {
    return {
      id: showing.id,
      filmTitle: showing.film.title,
      hallName: showing.hall.name,
      startsAt: showing.startsAt.toISOString(),
      price: showing.price,
    };
  }
}
