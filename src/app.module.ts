import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigsModule } from './config/config.module';
import { ConfigsService } from './config/config.service';
import { DataSourceModule } from './database/dataSource.module';
import { RedisModule } from './modules/redis/redis.module';
import { DriverModule } from './modules/driver/driver.module';
import { RideModule } from './modules/ride/ride.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ConfigsModule,
    DataSourceModule,
    TypeOrmModule.forRootAsync({
      inject: [ConfigsService],
      imports: [ConfigsModule],
      useFactory: (configsService: ConfigsService) => ({
        ...configsService.databaseConfig,
        autoLoadEntities: true,
      }),
    }),
    RedisModule,
    DriverModule,
    RideModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
