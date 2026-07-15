import { Controller, Post, Patch, Body, Param, Get, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { DriverService } from './driver.service';
import { CreateDriverDto } from './dto/create-driver.dto';
import { UpdateLocationDto } from './dto/update-location.dto';
import { UpdateStatusDto } from './dto/update-status.dto';

@ApiTags('drivers')
@Controller('drivers')
export class DriverController {
  constructor(private readonly driverService: DriverService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new driver' })
  @ApiResponse({ status: 201, description: 'Driver created successfully' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  create(@Body() createDriverDto: CreateDriverDto) {
    return this.driverService.create(createDriverDto);
  }

  @Post(':driverId/location')
  @ApiOperation({ summary: 'Update driver location in Redis GEO' })
  @ApiParam({ name: 'driverId', type: Number, description: 'Driver ID' })
  @ApiResponse({ status: 200, description: 'Location updated successfully' })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  updateLocation(
    @Param('driverId', ParseIntPipe) driverId: number,
    @Body() updateLocationDto: UpdateLocationDto,
  ) {
    return this.driverService.updateLocation(driverId, updateLocationDto);
  }

  @Patch(':driverId/status')
  @ApiOperation({ summary: 'Update driver status' })
  @ApiParam({ name: 'driverId', type: Number, description: 'Driver ID' })
  @ApiResponse({ status: 200, description: 'Status updated successfully' })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  updateStatus(
    @Param('driverId', ParseIntPipe) driverId: number,
    @Body() updateStatusDto: UpdateStatusDto,
  ) {
    return this.driverService.updateStatus(driverId, updateStatusDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all drivers' })
  @ApiResponse({ status: 200, description: 'List of all drivers' })
  findAll() {
    return this.driverService.findAll();
  }

  @Get(':driverId')
  @ApiOperation({ summary: 'Get a driver by ID' })
  @ApiParam({ name: 'driverId', type: Number, description: 'Driver ID' })
  @ApiResponse({ status: 200, description: 'Driver found' })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  findOne(@Param('driverId', ParseIntPipe) driverId: number) {
    return this.driverService.findOne(driverId);
  }
}
