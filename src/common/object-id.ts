import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { Types } from 'mongoose';

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export function isValidObjectId(value: unknown): value is string {
  return typeof value === 'string' && OBJECT_ID_PATTERN.test(value) && Types.ObjectId.isValid(value);
}

export function toObjectId(value: string, field = 'id'): Types.ObjectId {
  if (!isValidObjectId(value)) {
    throw new BadRequestException(`${field} must be a valid ObjectId (24 hexadecimal characters)`);
  }
  return new Types.ObjectId(value);
}

@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isValidObjectId(value)) {
      throw new BadRequestException('id must be a valid ObjectId (24 hexadecimal characters)');
    }
    return value;
  }
}
