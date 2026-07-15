import { config } from 'dotenv';
config();

const PORT = process.env.PORT || '3000';
const BASE_URL = `http://localhost:${PORT}/api/v1`;

async function runTest() {
  console.log('Starting Concurrency Test with Multiple Drivers...');

  // 1. Create 50 distinct drivers
  console.log('Creating 50 distinct drivers...');
  const driverPromises = Array.from({ length: 50 }).map((_, i) =>
    fetch(`${BASE_URL}/drivers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: `Concurrency Test Driver ${i + 1}` }),
    }).then(async (res) => {
      if (!res.ok) {
        throw new Error(`Failed to create driver: ${await res.text()}`);
      }
      return (await res.json()) as { id: number };
    }),
  );

  const drivers = await Promise.all(driverPromises);
  const driverIds = drivers.map((d) => d.id);
  console.log(`Successfully created 50 drivers. ID range: ${driverIds[0]} to ${driverIds[49]}`);

  // 2. Update locations for all 50 drivers to be near the pickup location
  console.log('Updating locations for all 50 drivers in Redis GEO...');
  const locationPromises = driverIds.map((driverId) =>
    fetch(`${BASE_URL}/drivers/${driverId}/location`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ latitude: 22.57, longitude: 88.36 }),
    }).then(async (res) => {
      if (!res.ok) {
        throw new Error(`Failed to update location for driver ${driverId}: ${await res.text()}`);
      }
    }),
  );

  await Promise.all(locationPromises);
  console.log('Successfully updated locations for all 50 drivers.');

  // 3. Create a ride
  const rideRes = await fetch(`${BASE_URL}/rides`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pickup: {
        latitude: 22.57,
        longitude: 88.36,
      },
    }),
  });
  if (!rideRes.ok) {
    throw new Error(`Failed to create ride: ${await rideRes.text()}`);
  }
  const ride = (await rideRes.json()) as unknown as { id: number };
  const rideId = ride.id;
  console.log(`Created ride with ID: ${rideId}`);

  // 4. Fire 50 concurrent accept requests, each from a different driver
  console.log(`Firing 50 concurrent accept requests for ride ${rideId} (one per driver)...`);
  const requests = driverIds.map((driverId) =>
    fetch(`${BASE_URL}/rides/${rideId}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ driverId }),
    }),
  );

  const responses = await Promise.all(requests);

  let successCount = 0;
  let failedCount = 0;
  const errors: string[] = [];

  for (let i = 0; i < responses.length; i++) {
    const res = responses[i];
    const driverId = driverIds[i];
    if (res.status === 201) {
      successCount++;
      const body = (await res.json()) as unknown as Response;
      console.log(`Driver ${driverId} successfully accepted the ride:`, JSON.stringify(body));
    } else {
      failedCount++;
      const body = (await res.json()) as unknown as Response;
      errors.push(`Driver ${driverId} failed with ${res.status}: ${JSON.stringify(body)}`);
    }
  }

  console.log(`\nResults:`);
  console.log(`Success: ${successCount}`);
  console.log(`Failed: ${failedCount}`);

  if (successCount === 1 && failedCount === 49) {
    console.log('\n✅ Concurrency test PASSED! Exactly one driver successfully accepted the ride.');
    process.exit(0);
  } else {
    console.error('\n❌ Concurrency test FAILED! Expected 1 success and 49 failures.');
    console.error(`Sample errors (first 5):`);
    errors.slice(0, 5).forEach((err) => console.error(err));
    process.exit(1);
  }
}

runTest().catch((err) => {
  console.error('Test run failed with error:', err);
  process.exit(1);
});
