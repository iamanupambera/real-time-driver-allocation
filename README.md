# Real-Time Driver Allocation System

A high-concurrency backend service designed for real-time driver allocation and ride assignment. Built using **NestJS**, **PostgreSQL**, and **Redis** for proximity-based driver discovery, concurrency control, and distributed lock management.

---

## 🏗️ Architecture Overview

The system handles driver updates, proximity searches, and concurrent assignment requests gracefully without race conditions.

### System Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Rider
    actor Driver
    participant Gateway as WebSockets Gateway (Socket.io)
    participant App as NestJS Application
    participant Redis as Redis GEO & Lock Cache
    participant DB as PostgreSQL Database

    %% Driver Updates
    Driver->>App: Update Location (POST /drivers/:id/location)
    App->>Redis: GEOADD drivers <lon> <lat> <driverId>
    App-->>Driver: 200 OK (Location Updated)

    %% Ride Request & Search
    Rider->>App: Request Ride (POST /rides)
    App->>DB: Save Ride (status: REQUESTED)
    App-->>Rider: 201 Created (Ride Info)

    Note over App: Start Background Driver Allocation

    App->>DB: Update Ride (status: SEARCHING)
    App->>Redis: GEOSEARCH drivers (Radius: 5km, Limit: 5)
    Redis-->>App: Nearest Driver IDs
    App->>DB: Filter drivers where status = AVAILABLE
    App->>Gateway: Notify available drivers (event: ride_request)
    Gateway-->>Driver: Emits ride_request

    %% Acceptance Flow & Concurrency
    Driver->>App: Accept Ride (POST /rides/:id/accept)
    Note over App: Concurrency Control Triggered
    App->>Redis: SET ride:{rideId}:lock <driverId> NX EX 5
    alt Lock Acquired (First Acceptor)
        Redis-->>App: OK (Lock Acquired)
        App->>DB: Begin Transaction (Pessimistic Write Lock on Ride)
        App->>DB: Verify Ride status is SEARCHING & Driver status is AVAILABLE
        App->>DB: Update Ride (status: ASSIGNED, assignedDriverId: <driverId>)
        App->>DB: Update Driver (status: BUSY)
        App->>DB: Commit Transaction
        App->>Redis: DEL ride:{rideId}:lock
        App->>Gateway: Broadcast Event (ride_assigned)
        App-->>Driver: 201 Created (Ride Assigned Successfully)
        Gateway-->>Rider: Emits ride_assigned
    else Lock Failed (Subsequent Acceptors / Race Conditions)
        Redis-->>App: Null (Lock Denied)
        App-->>Driver: 409 Conflict ("Ride is already being processed")
    end
```

---

## 🔒 Concurrency Handling & Lock Strategy

To ensure **exactly one driver** is successfully assigned a ride request under high concurrency (e.g., dozens of drivers accepting the same ride simultaneously), the system implements a two-tier locking mechanism:

1. **Safe Distributed Lock (Redis `SET NX EX` + Lua Script)**:
   - When an `/accept` request arrives, the application attempts to set a distributed lock in Redis:
     `SET ride:{rideId}:lock {driverId} NX EX 5`
   - Only the first request to hit Redis gets the lock. Subsequent requests are immediately rejected with a `409 Conflict` status, avoiding unnecessary database pressure.
   - **Safe Lock Release:** The lock is released inside a `finally` block using a Redis Lua script. This guarantees that a driver only deletes their own lock, preventing the accidental deletion of locks acquired by other drivers if the transaction takes longer than the lock TTL:
     ```lua
     if redis.call("get", KEYS[1]) == ARGV[1] then
       return redis.call("del", KEYS[1])
     else
       return 0
     end
     ```
2. **Database Pessimistic Write Lock (PostgreSQL `SELECT FOR UPDATE`)**:
   - Once the Redis lock is acquired, a database transaction starts.
   - It loads the ride record using a pessimistic write lock (`pessimistic_write`) to ensure that no other concurrent updates can modify the ride or driver status during assignment validation.
   - If the ride is already assigned, timed out, or the driver is busy, the transaction rolls back safely.

---

## ⏱️ Timeout and Retry Logic

If no driver accepts the ride within the specified windows:

1. **Progressive Search (0 - 10 minutes)**:
   - The background driver allocation loop runs for up to **10 minutes** (`600,000 ms`) with retry steps occurring every **30 seconds** (`30,000 ms`).
   - The search radius starts at **5 km** (notifying up to **5 nearest AVAILABLE** drivers) and expands progressively by **5 km** (and increases the limit by **5**) every **1 minute** (every 2 attempts), up to a maximum of **25 km** and a limit of **25** drivers.
2. **Timeout Transition**: If the ride is still unassigned after 10 minutes, the background loop transitions the ride's status to `TIMEOUT`.
   - **Race Condition Protection:** The status update to `TIMEOUT` is run as a conditional update (`UPDATE rides SET status = 'TIMEOUT' WHERE id = :id AND status = 'SEARCHING'`) to prevent overwriting a ride that was successfully accepted and assigned to a driver at the last second.
   - Any subsequent accept requests by drivers will be rejected with a `400 Bad Request` ("Ride has timed out").

---

## 🛠️ Technology Stack

- **Framework**: NestJS (TypeScript, Express)
- **Databases**: PostgreSQL (Relational & State Management), Redis (GEO commands & Distributed Locks)
- **WebSocket**: Socket.io (Real-Time notification broadcast)
- **ORM**: TypeORM
- **Infrastructure**: Docker & Docker Compose

---

## 🚀 Getting Started

### 📋 Prerequisites

Make sure you have [Docker](https://www.docker.com/) and [Docker Compose](https://docs.docker.com/compose/) installed on your machine.

### 🔌 Running the System with Docker Compose

To start PostgreSQL, Redis, and the NestJS application with a single command (which automatically runs migrations and seeds the database), run:

```bash
# 1. Copy the example environment variables
cp .env.example .env

# 2. Spin up the containers, run migrations & seeds, and start the server
docker-compose up --build
```

The server will start and listen on port **3000**:

- **API base URL**: `http://localhost:3000/api/v1`
- **Swagger Documentation**: [http://localhost:3000/api-docs](http://localhost:3000/api-docs)

---

## 🧪 Verification and Verification Tests

Scripts are provided to verify system correctness under concurrent load and retry scenarios.

### 1. Concurrency Verification Test

Simulates 50 distinct drivers trying to accept the same ride simultaneously.

To run the test:

1. Ensure the NestJS server is running (either locally or inside the Docker container).
2. Execute the following command:

```bash
npm run concurrency-test
```

#### Expected Behavior

- The script creates 50 unique drivers, sets their location to the pickup point, creates a ride, and fires 50 concurrent accept requests.
- Exactly **1 request** succeeds (`201 Created`), while the other **49 requests** fail (`409 Conflict` or `400 Bad Request`), demonstrating race-condition safety.

### 2. Idempotency Verification Test

Verifies that duplicate or retried ride acceptances by the same driver are handled idempotently.

To run the test:

1. Ensure the NestJS server is running.
2. Execute the following command:

```bash
npm run idempotency-test
```

#### Expected Behavior

- The script creates a driver and a ride request, accepts the ride, and then immediately retries the acceptance request.
- Both requests return a successful status code (`201 Created`) with identical assigned ride details, proving the endpoint is idempotent and handles network retries gracefully.

---

## 📖 API Endpoints Reference

### 1. Create Driver

- **Endpoint**: `POST /drivers`
- **Request Body**:

```json
{
  "name": "Jane Doe"
}
```

- **Response (201 Created)**:

```json
{
  "id": 1,
  "name": "Jane Doe",
  "status": "AVAILABLE",
  "createdAt": "2026-07-15T10:00:00.000Z",
  "updatedAt": "2026-07-15T10:00:00.000Z"
}
```

### 2. Update Driver Location

- **Endpoint**: `POST /drivers/:driverId/location`
- **Request Body**:

```json
{
  "latitude": 22.57,
  "longitude": 88.36
}
```

- **Response (200 OK)**:

```json
{
  "message": "Location updated for driver 1"
}
```

### 3. Update Driver Status

- **Endpoint**: `PATCH /drivers/:driverId/status`
- **Request Body**:

```json
{
  "status": "AVAILABLE"
}
```

### 4. Create Ride Request

- **Endpoint**: `POST /rides`
- **Request Body**:

```json
{
  "pickup": {
    "latitude": 22.57,
    "longitude": 88.36
  }
}
```

- **Response (201 Created)**:

```json
{
  "id": 1,
  "pickupLatitude": "22.5700000",
  "pickupLongitude": "88.3600000",
  "status": "REQUESTED",
  "assignedDriverId": null,
  "createdAt": "2026-07-15T10:01:00.000Z",
  "updatedAt": "2026-07-15T10:01:00.000Z"
}
```

### 5. Accept Ride Request

- **Endpoint**: `POST /rides/:rideId/accept`
- **Request Body**:

```json
{
  "driverId": 1
}
```

- **Response (201 Created)**:

```json
{
  "id": 1,
  "pickupLatitude": "22.5700000",
  "pickupLongitude": "88.3600000",
  "status": "ASSIGNED",
  "assignedDriverId": 1,
  "createdAt": "2026-07-15T10:01:00.000Z",
  "updatedAt": "2026-07-15T10:01:05.000Z"
}
```

---

## 📡 WebSockets Gateway (Real-Time Notifications)

Real-time notification is powered by Socket.io. Clients can connect to the root namespace.

### Event Subscriptions (Client to Server)

- **`register_driver`**: Used by a driver client to map their WebSocket session to their database driver ID.
  - Payload: `{ "driverId": 1 }`
- **`join_ride`**: Used by a rider client to join a private room for updates on a specific ride request.
  - Payload: `{ "rideId": 1 }`

### Event Broadcasts (Server to Client)

- **`ride_request`**: Broadcast to available drivers near the pickup location.
  - Payload:
    ```json
    {
      "rideId": 1,
      "pickup": {
        "latitude": 22.57,
        "longitude": 88.36
      }
    }
    ```
- **`ride_assigned`**: Broadcast to all clients in the ride room (e.g. the rider) when a driver accepts the ride.
  - Payload:
    ```json
    {
      "rideId": 1,
      "driverId": 1
    }
    ```
