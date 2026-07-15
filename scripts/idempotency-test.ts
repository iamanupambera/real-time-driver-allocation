import { config } from 'dotenv';
config();

const PORT = process.env.PORT || '3000';
const BASE_URL = `http://localhost:${PORT}/api/v1`;

async function testIdempotency() {
  console.log('Starting Idempotency Verification...');

  // 1. Create a driver
  const driverRes = await fetch(`${BASE_URL}/drivers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Idempotency Test Driver' }),
  });
  const driver = (await driverRes.json()) as { id: number };
  console.log(`Created driver with ID: ${driver.id}`);

  // 2. Update location
  await fetch(`${BASE_URL}/drivers/${driver.id}/location`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ latitude: 22.57, longitude: 88.36 }),
  });

  // 3. Create a ride
  const rideRes = await fetch(`${BASE_URL}/rides`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pickup: { latitude: 22.57, longitude: 88.36 },
    }),
  });
  const ride = (await rideRes.json()) as { id: number };
  console.log(`Created ride with ID: ${ride.id}`);

  // 4. Accept the ride (First accept request)
  console.log('Sending first accept request...');
  const acceptRes1 = await fetch(`${BASE_URL}/rides/${ride.id}/accept`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ driverId: driver.id }),
  });
  console.log(`First accept status: ${acceptRes1.status}`);
  const rideAfterAccept1 = (await acceptRes1.json()) as {
    status: string;
    assignedDriverId: number;
  };
  console.log('First accept body:', JSON.stringify(rideAfterAccept1));

  // 5. Retry accepting the ride (Second accept request - duplicate/retry)
  console.log('Sending second accept request (retry)...');
  const acceptRes2 = await fetch(`${BASE_URL}/rides/${ride.id}/accept`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ driverId: driver.id }),
  });
  console.log(`Second accept status: ${acceptRes2.status}`);
  const rideAfterAccept2 = (await acceptRes2.json()) as {
    status: string;
    assignedDriverId: number;
  };
  console.log('Second accept body:', JSON.stringify(rideAfterAccept2));

  // Verify: both should be successful (201 Created) and return the same assigned ride details
  if (acceptRes1.status === 201 && acceptRes2.status === 201) {
    if (rideAfterAccept2.status === 'ASSIGNED' && rideAfterAccept2.assignedDriverId === driver.id) {
      console.log(
        '\n✅ Idempotency test PASSED! Retried accept returned success with ride details.',
      );
      process.exit(0);
    }
  }

  console.error('\n❌ Idempotency test FAILED!');
  process.exit(1);
}

testIdempotency().catch((err) => {
  console.error('Test failed with error:', err);
  process.exit(1);
});
