import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Ride } from './entities/ride.entity';
import { RideRepository } from './repository/ride.repository';
import { RideService } from './ride.service';
import { RideController } from './ride.controller';
import { RideGateway } from './ride.gateway';
import { DriverModule } from '../driver/driver.module';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [TypeOrmModule.forFeature([Ride]), DriverModule, RedisModule],
  controllers: [RideController],
  providers: [RideService, RideRepository, RideGateway],
  exports: [RideService, RideRepository],
})
export class RideModule {}
