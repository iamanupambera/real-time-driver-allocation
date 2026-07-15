import { Injectable, NotFoundException } from '@nestjs/common';
import { Driver } from './entities/driver.entity';
import { DriverRepository } from './repository/driver.repository';
import { CreateDriverDto } from './dto/create-driver.dto';
import { UpdateLocationDto } from './dto/update-location.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class DriverService {
  constructor(
    private readonly driverRepository: DriverRepository,
    private readonly redisService: RedisService,
  ) {}

  async create(createDriverDto: CreateDriverDto): Promise<Driver> {
    return this.driverRepository.createDriver(createDriverDto);
  }

  async updateLocation(
    driverId: number,
    updateLocationDto: UpdateLocationDto,
  ): Promise<{ message: string }> {
    const driver = await this.driverRepository.findById(driverId);

    if (!driver) {
      throw new NotFoundException(`Driver with ID ${driverId} not found`);
    }

    await this.redisService.geoAdd(
      'drivers',
      updateLocationDto.longitude,
      updateLocationDto.latitude,
      driverId.toString(),
    );

    return { message: `Location updated for driver ${driverId}` };
  }

  async updateStatus(driverId: number, updateStatusDto: UpdateStatusDto): Promise<Driver> {
    const driver = await this.driverRepository.findById(driverId);

    if (!driver) {
      throw new NotFoundException(`Driver with ID ${driverId} not found`);
    }

    return this.driverRepository.updateStatus(driverId, updateStatusDto.status);
  }

  async findOne(driverId: number): Promise<Driver> {
    const driver = await this.driverRepository.findById(driverId);

    if (!driver) {
      throw new NotFoundException(`Driver with ID ${driverId} not found`);
    }

    return driver;
  }

  async findAll(): Promise<Driver[]> {
    return this.driverRepository.findAllDrivers();
  }
}
