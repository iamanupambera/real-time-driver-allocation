import { Module } from '@nestjs/common';
import { ConfigsModule } from '../config/config.module';
import { DataSourceService } from './dataSource.service';

@Module({
  imports: [ConfigsModule],
  providers: [DataSourceService],
  exports: [DataSourceService],
})
export class DataSourceModule {}
