import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { Ride } from '../entities/ride.entity';
import { RideStatus } from '../../../common/enums/ride-status.enum';

@Injectable()
export class RideRepository extends Repository<Ride> {
  constructor(readonly dataSource: DataSource) {
    super(Ride, dataSource.createEntityManager());
  }

  async createRide(pickupLatitude: number, pickupLongitude: number): Promise<Ride> {
    const ride = this.create({
      pickupLatitude,
      pickupLongitude,
      status: RideStatus.REQUESTED,
    });
    return this.save(ride);
  }

  async findById(id: number): Promise<Ride | null> {
    return this.findOne({ where: { id } });
  }

  async updateStatus(id: number, status: RideStatus): Promise<Ride> {
    await this.update(id, { status });
    return this.findOneOrFail({ where: { id } });
  }

  async assignDriver(
    id: number,
    driverId: number,
    status: RideStatus = RideStatus.ASSIGNED,
  ): Promise<Ride> {
    await this.update(id, { assignedDriverId: driverId, status });
    return this.findOneOrFail({ where: { id } });
  }
}
