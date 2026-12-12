import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { isValidObjectId } from '../common/object-id';
import { FilmsService } from '../films/films.service';
import { HallsService } from '../halls/halls.service';
import { CreateShowingDto } from './dto/create-showing.dto';
import { GetShowingsQueryDto } from './dto/get-showings-query.dto';
import { ShowingPageDto } from './dto/showing-page.dto';
import { CreatedShowingResponseDto, ShowingResponseDto } from './dto/showing-response.dto';
import { Showing, ShowingDocument } from './schemas/showing.schema';

@Injectable()
export class ShowingsService {
  constructor(
    @InjectModel(Showing.name) private readonly showingModel: Model<Showing>,
    private readonly filmsService: FilmsService,
    private readonly hallsService: HallsService,
  ) {}

  async create(dto: CreateShowingDto): Promise<CreatedShowingResponseDto> {
    const film = await this.filmsService.findById(dto.filmId);
    if (!film) throw new BadRequestException(`Film with id "${dto.filmId}" not found`);

    const hall = await this.hallsService.findById(dto.hallId);
    if (!hall) throw new BadRequestException(`Hall with id "${dto.hallId}" not found`);

    const seats = this.hallsService.getSeats(hall).map(({ row, seat }) => ({
      row,
      seat,
      bookingId: null,
    }));

    const showing = await this.showingModel.create({
      film: film._id,
      hall: hall._id,
      startsAt: new Date(dto.startsAt),
      price: dto.price,
      seats,
      bookings: [],
    });

    return this.toCreatedView(showing);
  }

  async findAll(query: GetShowingsQueryDto): Promise<ShowingPageDto> {
    const { page = 1, limit = 20, sort = 'asc' } = query;
    const filter: Record<string, unknown> = {};

    if (query.filmId) filter.film = new Types.ObjectId(query.filmId);
    if (query.date) {
      const start = new Date(`${query.date}T00:00:00.000Z`);
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      filter.startsAt = { $gte: start, $lt: end };
    }

    const direction = sort === 'desc' ? -1 : 1;
    const [showings, total] = await Promise.all([
      this.showingModel
        .find(filter)
        .select('film hall startsAt price')
        .populate('film', 'title')
        .populate('hall', 'name')
        .sort({ startsAt: direction, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<any[]>()
        .exec(),
      this.showingModel.countDocuments(filter).exec(),
    ]);

    return { items: showings.map((showing) => this.toView(showing)), total, page, limit };
  }

  async findOne(id: string): Promise<ShowingResponseDto> {
    if (!isValidObjectId(id)) {
      throw new BadRequestException('id must be a valid ObjectId (24 hexadecimal characters)');
    }

    const showing = await this.showingModel
      .findById(id)
      .select('film hall startsAt price')
      .populate('film', 'title')
      .populate('hall', 'name')
      .lean()
      .exec();

    if (!showing) throw new NotFoundException(`Showing with id "${id}" not found`);
    return this.toView(showing);
  }

  private toView(showing: any): ShowingResponseDto {
    const film = showing.film as { title?: string } | null;
    const hall = showing.hall as { name?: string } | null;
    if (!film?.title || !hall?.name) {
      throw new InternalServerErrorException('Showing references a missing film or hall');
    }

    return {
      id: showing._id.toString(),
      filmTitle: film.title,
      hallName: hall.name,
      startsAt: new Date(showing.startsAt).toISOString(),
      price: showing.price,
    };
  }

  private toCreatedView(showing: ShowingDocument): CreatedShowingResponseDto {
    return {
      id: showing._id.toString(),
      filmId: showing.film.toString(),
      hallId: showing.hall.toString(),
      startsAt: showing.startsAt.toISOString(),
      price: showing.price,
    };
  }
}
