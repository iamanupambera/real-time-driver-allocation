import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { Driver } from '../entities/driver.entity';
import { CreateDriverDto } from '../dto/create-driver.dto';
import { DriverStatus } from '../../../common/enums/driver-status.enum';

@Injectable()
export class DriverRepository extends Repository<Driver> {
  constructor(readonly dataSource: DataSource) {
    super(Driver, dataSource.createEntityManager());
  }

  async createDriver(createDriverDto: CreateDriverDto): Promise<Driver> {
    const driver = this.create(createDriverDto);
    return this.save(driver);
  }

  async findById(id: number): Promise<Driver | null> {
    return this.findOne({ where: { id } });
  }

  async findAllDrivers(): Promise<Driver[]> {
    return this.find({ order: { createdAt: 'DESC' } });
  }

  async updateStatus(id: number, status: DriverStatus): Promise<Driver> {
    await this.update(id, { status });
    return this.findOneOrFail({ where: { id } });
  }
}
