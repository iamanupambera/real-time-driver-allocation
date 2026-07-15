import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateDriverDto {
  @ApiProperty({
    description: 'Name of the driver',
    example: 'Rahul',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  name: string;
}
