import { IsNotEmpty, IsNumber, ValidateNested, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class PickupDto {
  @ApiProperty({
    description: 'Latitude of pickup location',
    example: 22.57,
  })
  @IsNumber()
  @IsNotEmpty()
  @Min(-90)
  @Max(90)
  latitude: number;

  @ApiProperty({
    description: 'Longitude of pickup location',
    example: 88.36,
  })
  @IsNumber()
  @IsNotEmpty()
  @Min(-180)
  @Max(180)
  longitude: number;
}

export class CreateRideDto {
  @ApiProperty({
    description: 'Pickup location coordinates',
    type: PickupDto,
  })
  @ValidateNested()
  @Type(() => PickupDto)
  @IsNotEmpty()
  pickup: PickupDto;
}
