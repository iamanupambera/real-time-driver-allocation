import { Controller, Post, Body, Param, ParseIntPipe, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { RideService } from './ride.service';
import { CreateRideDto } from './dto/create-ride.dto';
import { AcceptRideDto } from './dto/accept-ride.dto';

@ApiTags('rides')
@Controller('rides')
export class RideController {
  constructor(private readonly rideService: RideService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new ride request' })
  @ApiResponse({ status: 201, description: 'Ride request created successfully' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  create(@Body() createRideDto: CreateRideDto) {
    return this.rideService.create(createRideDto);
  }

  @Post(':rideId/accept')
  @ApiOperation({ summary: 'Accept a ride request' })
  @ApiParam({ name: 'rideId', type: Number, description: 'Ride ID' })
  @ApiResponse({ status: 201, description: 'Ride accepted successfully' })
  @ApiResponse({
    status: 400,
    description: 'Ride already assigned, timed out, or driver unavailable',
  })
  @ApiResponse({ status: 409, description: 'Ride is already being processed (lock active)' })
  accept(@Param('rideId', ParseIntPipe) rideId: number, @Body() acceptRideDto: AcceptRideDto) {
    return this.rideService.accept(rideId, acceptRideDto);
  }

  @Get(':rideId')
  @ApiOperation({ summary: 'Get details of a ride' })
  @ApiParam({ name: 'rideId', type: Number, description: 'Ride ID' })
  @ApiResponse({ status: 200, description: 'Ride details' })
  @ApiResponse({ status: 404, description: 'Ride not found' })
  findOne(@Param('rideId', ParseIntPipe) rideId: number) {
    return this.rideService.findOne(rideId);
  }
}
