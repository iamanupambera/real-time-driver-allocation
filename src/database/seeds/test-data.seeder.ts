import { Seeder } from 'typeorm-extension';
import { DataSource } from 'typeorm';
import { Driver } from '../../modules/driver/entities/driver.entity';
import { Ride } from '../../modules/ride/entities/ride.entity';
import { DriverStatus } from '../../common/enums/driver-status.enum';
import { RideStatus } from '../../common/enums/ride-status.enum';

export default class TestDataSeeder implements Seeder {
  public async run(dataSource: DataSource): Promise<any> {
    const driverRepository = dataSource.getRepository(Driver);
    const rideRepository = dataSource.getRepository(Ride);

    // 1. Seed Drivers if they don't exist
    const driverCount = await driverRepository.count();
    if (driverCount === 0) {
      console.log('Seeding initial drivers...');
      await driverRepository.insert([
        { name: 'Rahul Sharma', status: DriverStatus.AVAILABLE },
        { name: 'Priya Patel', status: DriverStatus.AVAILABLE },
        { name: 'Amit Kumar', status: DriverStatus.BUSY },
        { name: 'Vikram Singh', status: DriverStatus.OFFLINE },
        { name: 'Neha Gupta', status: DriverStatus.AVAILABLE },
      ]);
      console.log('Drivers seeded successfully.');
    } else {
      console.log('Drivers table already contains data. Skipping driver seed.');
    }

    // 2. Seed Rides if they don't exist
    const rideCount = await rideRepository.count();
    if (rideCount === 0) {
      console.log('Seeding initial rides...');
      await rideRepository.insert([
        {
          pickupLatitude: 22.572645,
          pickupLongitude: 88.363892,
          status: RideStatus.REQUESTED,
        },
        {
          pickupLatitude: 22.580211,
          pickupLongitude: 88.371233,
          status: RideStatus.SEARCHING,
        },
        {
          pickupLatitude: 22.565431,
          pickupLongitude: 88.356789,
          status: RideStatus.TIMEOUT,
        },
      ]);
      console.log('Rides seeded successfully.');
    } else {
      console.log('Rides table already contains data. Skipping ride seed.');
    }
  }
}
