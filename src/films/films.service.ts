import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { isValidObjectId } from '../common/object-id';
import { Showing } from '../showings/schemas/showing.schema';
import { CreateFilmDto } from './dto/create-film.dto';
import { FilmResponseDto } from './dto/film-response.dto';
import { UpdateFilmDto } from './dto/update-film.dto';
import { Film, FilmDocument } from './schemas/film.schema';

type FilmLike = Film & { _id: Types.ObjectId };

function toResponse(film: FilmDocument | FilmLike): FilmResponseDto {
  return {
    id: film._id.toString(),
    title: film.title,
    durationMinutes: film.durationMinutes,
    releaseYear: film.releaseYear,
  };
}

@Injectable()
export class FilmsService {
  constructor(
    @InjectModel(Film.name) private readonly filmModel: Model<Film>,
    @InjectModel(Showing.name) private readonly showingModel: Model<Showing>,
  ) {}

  async create(dto: CreateFilmDto): Promise<FilmResponseDto> {
    const film = await this.filmModel.create(dto);
    return toResponse(film);
  }

  async findAll(): Promise<FilmResponseDto[]> {
    const films = await this.filmModel.find().sort({ _id: 1 }).lean<FilmLike[]>().exec();
    return films.map(toResponse);
  }

  async findById(id: string): Promise<FilmDocument | null> {
    if (!isValidObjectId(id)) return null;
    return this.filmModel.findById(id).exec();
  }

  async findOne(id: string): Promise<FilmResponseDto> {
    const film = await this.findById(id);
    if (!film) throw new NotFoundException(`Film with id "${id}" not found`);
    return toResponse(film);
  }

  async update(id: string, dto: UpdateFilmDto): Promise<FilmResponseDto> {
    if (!isValidObjectId(id)) throw new NotFoundException(`Film with id "${id}" not found`);
    const film = await this.filmModel
      .findByIdAndUpdate(id, dto, { returnDocument: 'after', runValidators: true })
      .exec();
    if (!film) throw new NotFoundException(`Film with id "${id}" not found`);
    return toResponse(film);
  }

  async remove(id: string): Promise<void> {
    const film = await this.findById(id);
    if (!film) throw new NotFoundException(`Film with id "${id}" not found`);

    const referenced = await this.showingModel.exists({ film: film._id });
    if (referenced) {
      throw new ConflictException(
        `Film with id "${id}" cannot be deleted because at least one showing references it`,
      );
    }

    const result = await this.filmModel.deleteOne({ _id: film._id }).exec();
    if (!result.deletedCount) throw new NotFoundException(`Film with id "${id}" not found`);
  }
}
