import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { Repository } from 'typeorm';
import { isDatabaseError } from '../common/database-error';
import { CreateHallDto } from './dto/create-hall.dto';
import { Hall, HallSeat } from './entities/hall.entity';

@Injectable()
export class HallsService {
  constructor(@InjectRepository(Hall) private readonly halls: Repository<Hall>) {}

  async create(dto: CreateHallDto): Promise<Hall> {
    try {
      return await this.halls.save(this.halls.create(dto));
    } catch (error) {
      if (isDatabaseError(error, '23505', 'uq_halls_name')) {
        throw new ConflictException(`Hall with name "${dto.name}" already exists`);
      }
      throw error;
    }
  }

  findAll(): Promise<Hall[]> {
    return this.halls.find({ order: { id: 'ASC' } });
  }

  findById(id: string): Promise<Hall | null> {
    return isUUID(id) ? this.halls.findOneBy({ id }) : Promise.resolve(null);
  }

  async findOne(id: string): Promise<Hall> {
    const hall = await this.findById(id);
    if (!hall) throw new NotFoundException(`Hall with id "${id}" not found`);
    return hall;
  }

  getSeats(hall: Hall): HallSeat[] {
    const seats: HallSeat[] = [];
    for (let row = 1; row <= hall.rows; row += 1) {
      for (let seat = 1; seat <= hall.seatsPerRow; seat += 1) seats.push({ row, seat });
    }
    return seats;
  }

  async findOneWithSeats(id: string): Promise<Hall & { seats: HallSeat[] }> {
    const hall = await this.findOne(id);
    return { ...hall, seats: this.getSeats(hall) };
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    try {
      const result = await this.halls.delete(id);
      if (!result.affected) throw new NotFoundException(`Hall with id "${id}" not found`);
    } catch (error) {
      if (isDatabaseError(error, '23503')) {
        throw new ConflictException(`Hall with id "${id}" cannot be deleted because at least one showing references it`);
      }
      throw error;
    }
  }
}
