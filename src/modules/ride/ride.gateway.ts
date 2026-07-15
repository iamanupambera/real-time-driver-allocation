import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({ cors: { origin: '*' } })
export class RideGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private driverSockets = new Map<number, string>();

  handleConnection(client: Socket) {
    const driverId = client.handshake.query.driverId;
    if (driverId) {
      this.driverSockets.set(Number(driverId), client.id);
    }
  }

  handleDisconnect(client: Socket) {
    for (const [driverId, socketId] of this.driverSockets.entries()) {
      if (socketId === client.id) {
        this.driverSockets.delete(driverId);
        break;
      }
    }
  }

  @SubscribeMessage('register_driver')
  handleRegisterDriver(client: Socket, data: { driverId: number }) {
    if (data && data.driverId) {
      this.driverSockets.set(Number(data.driverId), client.id);
    }
  }

  @SubscribeMessage('join_ride')
  handleJoinRide(client: Socket, data: { rideId: number }) {
    if (data && data.rideId) {
      void client.join(`ride_${data.rideId}`);
    }
  }

  sendRideRequest(
    driverIds: number[],
    payload: { rideId: number; pickup: { latitude: number; longitude: number } },
  ) {
    for (const driverId of driverIds) {
      const socketId = this.driverSockets.get(driverId);
      if (socketId) {
        this.server.to(socketId).emit('ride_request', payload);
      }
    }
  }

  sendRideAssigned(rideId: number, driverId: number) {
    this.server.to(`ride_${rideId}`).emit('ride_assigned', {
      rideId,
      driverId,
    });
  }
}
