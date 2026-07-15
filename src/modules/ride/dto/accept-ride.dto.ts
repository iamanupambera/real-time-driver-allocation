import { IsInt, IsNotEmpty, IsPositive } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AcceptRideDto {
  @ApiProperty({
    description: 'ID of the driver accepting the ride',
    example: 2,
  })
  @IsInt()
  @IsPositive()
  @IsNotEmpty()
  driverId: number;
}
