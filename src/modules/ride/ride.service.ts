import {
  Injectable,
  Logger,
  ConflictException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { RideRepository } from './repository/ride.repository';
import { DriverRepository } from '../driver/repository/driver.repository';
import { Driver } from '../driver/entities/driver.entity';
import { RedisService } from '../redis/redis.service';
import { RideGateway } from './ride.gateway';
import { CreateRideDto } from './dto/create-ride.dto';
import { AcceptRideDto } from './dto/accept-ride.dto';
import { RideStatus } from '../../common/enums/ride-status.enum';
import { DriverStatus } from '../../common/enums/driver-status.enum';
import { Ride } from './entities/ride.entity';

@Injectable()
export class RideService {
  private readonly logger = new Logger(RideService.name);

  constructor(
    private readonly rideRepository: RideRepository,
    private readonly driverRepository: DriverRepository,
    private readonly redisService: RedisService,
    private readonly rideGateway: RideGateway,
    private readonly dataSource: DataSource,
  ) {}

  async create(createRideDto: CreateRideDto): Promise<Ride> {
    const ride = await this.rideRepository.createRide(
      createRideDto.pickup.latitude,
      createRideDto.pickup.longitude,
    );

    this.allocateDriver(ride.id).catch((err) => {
      this.logger.error(`Error during driver allocation for ride ${ride.id}:`, err);
    });

    return ride;
  }

  async allocateDriver(rideId: number): Promise<void> {
    let ride = await this.rideRepository.findById(rideId);
    if (!ride || ride.status !== RideStatus.REQUESTED) {
      return;
    }

    ride = await this.rideRepository.updateStatus(rideId, RideStatus.SEARCHING);

    const searchDurationMs = 10 * 60 * 1000; // 10 minutes
    const stepIntervalMs = 30000; // 30 seconds
    const startTime = Date.now();

    let attempt = 1;

    while (Date.now() - startTime < searchDurationMs) {
      const elapsedMs = Date.now() - startTime;
      const elapsedMinutes = Math.floor(elapsedMs / 60000);
      const radius = Math.min(5 + elapsedMinutes * 5, 25);
      const limit = Math.min(5 + elapsedMinutes * 5, 25);

      const stepDrivers = await this.searchAndNotify(ride, radius, limit);

      if (stepDrivers && stepDrivers.length > 0) {
        this.logger.log(
          `Attempt ${attempt}: Notified ${stepDrivers.length} drivers in ${radius}km radius for ride ${rideId}`,
        );
      }

      await new Promise((resolve) => setTimeout(resolve, stepIntervalMs));

      ride = await this.rideRepository.findById(rideId);
      if (!ride || ride.status !== RideStatus.SEARCHING) {
        return;
      }

      attempt++;
    }

    const updateResult = await this.rideRepository.update(
      { id: rideId, status: RideStatus.SEARCHING },
      { status: RideStatus.TIMEOUT },
    );

    if (updateResult.affected && updateResult.affected > 0) {
      this.logger.log(`Ride ${rideId} allocation timed out after 10 minutes.`);
    }
  }

  private async searchAndNotify(
    ride: Ride,
    radius: number,
    limit: number,
  ): Promise<number[] | null> {
    const driverIdsStr = await this.redisService.geoSearch(
      'drivers',
      Number(ride.pickupLongitude),
      Number(ride.pickupLatitude),
      radius,
      'km',
      limit,
    );

    if (!driverIdsStr || driverIdsStr.length === 0) {
      return null;
    }

    const driverIds = driverIdsStr.map(Number);

    // Filter out drivers who are on notification cooldown (using Redis key check)
    const cooldownChecks = driverIds.map(async (driverId) => {
      const key = `driver:${driverId}:ride:${ride.id}:notified`;
      const notified = await this.redisService.get(key);
      return { driverId, onCooldown: notified !== null };
    });

    const cooldownResults = await Promise.all(cooldownChecks);
    const eligibleDriverIds = cooldownResults
      .filter((res) => !res.onCooldown)
      .map((res) => res.driverId);

    if (eligibleDriverIds.length === 0) {
      return null;
    }

    const availableDrivers = await this.driverRepository.find({
      where: {
        id: In(eligibleDriverIds),
        status: DriverStatus.AVAILABLE,
      },
    });

    if (availableDrivers.length === 0) {
      return null;
    }

    const notifiedDriverIds = availableDrivers.map((d) => d.id);
    this.rideGateway.sendRideRequest(notifiedDriverIds, {
      rideId: ride.id,
      pickup: {
        latitude: Number(ride.pickupLatitude),
        longitude: Number(ride.pickupLongitude),
      },
    });

    // Set Redis cooldown key for all successfully notified drivers with 60 seconds TTL
    const cooldownSets = notifiedDriverIds.map((driverId) => {
      const key = `driver:${driverId}:ride:${ride.id}:notified`;
      return this.redisService.set(key, 'true', 60);
    });
    await Promise.all(cooldownSets);

    return notifiedDriverIds;
  }

  async accept(rideId: number, acceptRideDto: AcceptRideDto): Promise<Ride> {
    const driverId = acceptRideDto.driverId;
    const lockKey = `ride:${rideId}:lock`;

    const acquired = await this.redisService.acquireLock(lockKey, driverId.toString(), 5);
    if (!acquired) {
      throw new ConflictException('Ride is already being processed');
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        const ride = await manager.findOne(Ride, {
          where: { id: rideId },
          lock: { mode: 'pessimistic_write' },
        });

        if (!ride) {
          throw new NotFoundException(`Ride with ID ${rideId} not found`);
        }

        // Idempotency check: if already assigned to the requesting driver, return success
        if (ride.status === RideStatus.ASSIGNED) {
          if (ride.assignedDriverId === driverId) {
            return ride;
          }
          throw new BadRequestException('Ride already assigned');
        }

        if (ride.status === RideStatus.TIMEOUT) {
          throw new BadRequestException('Ride has timed out');
        }

        const driver = await manager.findOneBy(Driver, { id: driverId });
        if (!driver) {
          throw new NotFoundException(`Driver with ID ${driverId} not found`);
        }

        if (driver.status !== DriverStatus.AVAILABLE) {
          throw new BadRequestException('Driver is not available');
        }

        ride.status = RideStatus.ASSIGNED;
        ride.assignedDriverId = driverId;
        await manager.save(ride);

        driver.status = DriverStatus.BUSY;
        await manager.save(driver);

        this.rideGateway.sendRideAssigned(rideId, driverId);

        return ride;
      });
    } finally {
      await this.redisService.releaseLock(lockKey, driverId.toString());
    }
  }

  async findOne(rideId: number): Promise<Ride> {
    const ride = await this.rideRepository.findById(rideId);
    if (!ride) {
      throw new NotFoundException(`Ride with ID ${rideId} not found`);
    }
    return ride;
  }
}
