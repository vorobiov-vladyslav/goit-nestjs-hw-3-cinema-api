import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { isDuplicateKeyError } from '../common/mongo-error';
import { isValidObjectId } from '../common/object-id';
import { Showing } from '../showings/schemas/showing.schema';
import { CreateHallDto } from './dto/create-hall.dto';
import { HallResponseDto, HallWithSeatsResponseDto } from './dto/hall-response.dto';
import { Hall, HallDocument, HallSeat } from './schemas/hall.schema';

type HallLike = Hall & { _id: Types.ObjectId };

function toResponse(hall: HallDocument | HallLike): HallResponseDto {
  return {
    id: hall._id.toString(),
    name: hall.name,
    rows: hall.rows,
    seatsPerRow: hall.seatsPerRow,
  };
}

@Injectable()
export class HallsService {
  constructor(
    @InjectModel(Hall.name) private readonly hallModel: Model<Hall>,
    @InjectModel(Showing.name) private readonly showingModel: Model<Showing>,
  ) {}

  async create(dto: CreateHallDto): Promise<HallResponseDto> {
    try {
      const hall = await this.hallModel.create(dto);
      return toResponse(hall);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException(`Hall with name "${dto.name}" already exists`);
      }
      throw error;
    }
  }

  async findAll(): Promise<HallResponseDto[]> {
    const halls = await this.hallModel.find().sort({ _id: 1 }).lean<HallLike[]>().exec();
    return halls.map(toResponse);
  }

  async findById(id: string): Promise<HallDocument | null> {
    if (!isValidObjectId(id)) return null;
    return this.hallModel.findById(id).exec();
  }

  async findOne(id: string): Promise<HallResponseDto> {
    const hall = await this.findById(id);
    if (!hall) throw new NotFoundException(`Hall with id "${id}" not found`);
    return toResponse(hall);
  }

  getSeats(hall: Pick<Hall, 'rows' | 'seatsPerRow'>): HallSeat[] {
    const seats: HallSeat[] = [];
    for (let row = 1; row <= hall.rows; row += 1) {
      for (let seat = 1; seat <= hall.seatsPerRow; seat += 1) seats.push({ row, seat });
    }
    return seats;
  }

  async findOneWithSeats(id: string): Promise<HallWithSeatsResponseDto> {
    const hall = await this.findById(id);
    if (!hall) throw new NotFoundException(`Hall with id "${id}" not found`);
    return { ...toResponse(hall), seats: this.getSeats(hall) };
  }

  async remove(id: string): Promise<void> {
    const hall = await this.findById(id);
    if (!hall) throw new NotFoundException(`Hall with id "${id}" not found`);

    const referenced = await this.showingModel.exists({ hall: hall._id });
    if (referenced) {
      throw new ConflictException(
        `Hall with id "${id}" cannot be deleted because at least one showing references it`,
      );
    }

    const result = await this.hallModel.deleteOne({ _id: hall._id }).exec();
    if (!result.deletedCount) throw new NotFoundException(`Hall with id "${id}" not found`);
  }
}
