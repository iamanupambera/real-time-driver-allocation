import { IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { DriverStatus } from '../../../common/enums/driver-status.enum';

export class UpdateStatusDto {
  @ApiProperty({
    description: 'New status of the driver',
    enum: DriverStatus,
    example: DriverStatus.AVAILABLE,
  })
  @IsEnum(DriverStatus)
  @IsNotEmpty()
  status: DriverStatus;
}
