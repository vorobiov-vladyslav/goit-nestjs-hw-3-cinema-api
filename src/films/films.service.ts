import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { Repository } from 'typeorm';
import { isDatabaseError } from '../common/database-error';
import { CreateFilmDto } from './dto/create-film.dto';
import { UpdateFilmDto } from './dto/update-film.dto';
import { Film } from './entities/film.entity';

@Injectable()
export class FilmsService {
  constructor(@InjectRepository(Film) private readonly films: Repository<Film>) {}

  create(dto: CreateFilmDto): Promise<Film> {
    return this.films.save(this.films.create(dto));
  }

  findAll(): Promise<Film[]> {
    return this.films.find({ order: { id: 'ASC' } });
  }

  findById(id: string): Promise<Film | null> {
    return isUUID(id) ? this.films.findOneBy({ id }) : Promise.resolve(null);
  }

  async findOne(id: string): Promise<Film> {
    const film = await this.findById(id);
    if (!film) throw new NotFoundException(`Film with id "${id}" not found`);
    return film;
  }

  async update(id: string, dto: UpdateFilmDto): Promise<Film> {
    const film = await this.findOne(id);
    return this.films.save(Object.assign(film, dto));
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    try {
      const result = await this.films.delete(id);
      if (!result.affected) throw new NotFoundException(`Film with id "${id}" not found`);
    } catch (error) {
      if (isDatabaseError(error, '23503')) {
        throw new ConflictException(`Film with id "${id}" cannot be deleted because at least one showing references it`);
      }
      throw error;
    }
  }
}
