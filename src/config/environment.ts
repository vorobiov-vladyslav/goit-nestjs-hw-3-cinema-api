import { plainToInstance, Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsString, Matches, Max, Min, validateSync } from 'class-validator';

export class Environment {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV = 'development';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3000;

  @IsString()
  @IsNotEmpty()
  @Matches(/^mongodb(\+srv)?:\/\/\S+$/i, {
    message: 'MONGODB_URI must be a mongodb:// or mongodb+srv:// URI',
  })
  MONGODB_URI: string;
}

export function validateEnvironment(input: Record<string, unknown>): Environment {
  const config = plainToInstance(Environment, input);
  const errors = validateSync(config);
  if (errors.length) {
    // Only field names: never echo a connection string that may contain credentials.
    throw new Error('Invalid configuration: ' + errors.map((error) => error.property).join(', '));
  }
  return config;
}
