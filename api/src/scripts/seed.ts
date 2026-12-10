/**
 * Idempotent demo seed.
 *
 * Run from the api/ folder with `npm run seed`.
 * - Creates (or reuses) the three demo accounts.
 * - Ensures their roles are PASSENGER / OPERATOR / ADMIN.
 * - Inserts a set of Bangladesh Railway routes when they are missing.
 * - Creates the approved idempotency indexes.
 *
 * Existing accounts keep their current password; missing accounts are created
 * through Better Auth so passwords are hashed exactly like normal sign-up.
 */
import "dotenv/config";
import { ObjectId } from "mongodb";

import {
  connectToMongoDB,
  db,
  disconnectFromMongoDB,
} from "../config/db.ts";
import { auth } from "../lib/auth.ts";
import type { Role } from "../lib/roles.ts";
import { userCollection } from "../modules/identity/user.model.ts";
import { bookingsCollection } from "../modules/booking/booking.model.ts";
import { paymentsCollection } from "../modules/payment/payment.model.ts";
import { trainCollection, type Train } from "../modules/train/train.model.ts";

interface DemoUser {
  name: string;
  email: string;
  password: string;
  role: Role;
}

const DEMO_USERS: DemoUser[] = [
  {
    name: "Railway Admin",
    email: "admin@railway.com",
    password: "Admin@1234",
    role: "ADMIN",
  },
  {
    name: "Railway Operator",
    email: "operator@railway.com",
    password: "Operator@1234",
    role: "OPERATOR",
  },
  {
    name: "Demo Passenger",
    email: "passenger@railway.com",
    password: "Passenger@1234",
    role: "PASSENGER",
  },
];

interface DemoTrain {
  name: string;
  number: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  fareTaka: number;
}

const DEMO_TRAINS: DemoTrain[] = [
  { name: "Suborno Express", number: "701", origin: "Dhaka", destination: "Chattogram", departureTime: "16:30", arrivalTime: "22:00", fareTaka: 850 },
  { name: "Parjotak Express", number: "803", origin: "Dhaka", destination: "Chattogram", departureTime: "06:00", arrivalTime: "12:30", fareTaka: 750 },
  { name: "Mohanagar Provati", number: "721", origin: "Dhaka", destination: "Chattogram", departureTime: "07:15", arrivalTime: "13:45", fareTaka: 780 },
  { name: "Turna Nishitha", number: "742", origin: "Chattogram", destination: "Dhaka", departureTime: "23:00", arrivalTime: "05:30", fareTaka: 820 },
  { name: "Sundarban Express", number: "726", origin: "Dhaka", destination: "Khulna", departureTime: "08:00", arrivalTime: "14:20", fareTaka: 700 },
  { name: "Chitra Express", number: "764", origin: "Dhaka", destination: "Khulna", departureTime: "19:00", arrivalTime: "03:30", fareTaka: 720 },
  { name: "Padma Express", number: "759", origin: "Dhaka", destination: "Rajshahi", departureTime: "22:30", arrivalTime: "05:00", fareTaka: 800 },
  { name: "Silk City Express", number: "753", origin: "Dhaka", destination: "Rajshahi", departureTime: "14:40", arrivalTime: "21:10", fareTaka: 760 },
  { name: "Ekota Express", number: "706", origin: "Dhaka", destination: "Dinajpur", departureTime: "20:00", arrivalTime: "04:30", fareTaka: 650 },
  { name: "Rangpur Express", number: "771", origin: "Dhaka", destination: "Rangpur", departureTime: "21:10", arrivalTime: "05:20", fareTaka: 680 },
  { name: "Mymensingh Express", number: "735", origin: "Dhaka", destination: "Mymensingh", departureTime: "17:15", arrivalTime: "20:45", fareTaka: 300 },
  { name: "Jamuna Express", number: "746", origin: "Dhaka", destination: "Jamalpur", departureTime: "23:30", arrivalTime: "04:40", fareTaka: 420 },
  { name: "Sylhet Express", number: "714", origin: "Dhaka", destination: "Sylhet", departureTime: "21:00", arrivalTime: "04:00", fareTaka: 620 },
  { name: "Upaban Express", number: "738", origin: "Dhaka", destination: "Sylhet", departureTime: "22:00", arrivalTime: "05:10", fareTaka: 640 },
  { name: "Cox's Bazar Express", number: "814", origin: "Dhaka", destination: "Cox's Bazar", departureTime: "06:30", arrivalTime: "14:30", fareTaka: 950 },
  { name: "Benapole Express", number: "796", origin: "Dhaka", destination: "Benapole", departureTime: "23:20", arrivalTime: "06:10", fareTaka: 700 },
];

async function ensureIndexes() {
  const attempts: { label: string; run: () => Promise<unknown> }[] = [
    {
      label: "trains.number",
      run: () => trainCollection.createIndex({ number: 1 }),
    },
    {
      label: "bookings.providerTransactionId (unique)",
      run: () =>
        bookingsCollection.createIndex(
          { providerTransactionId: 1 },
          { unique: true }
        ),
    },
    {
      label: "payments.providerTransactionId (unique)",
      run: () =>
        paymentsCollection.createIndex(
          { providerTransactionId: 1 },
          { unique: true }
        ),
    },
    {
      label: "payments.bookingId (unique)",
      run: () =>
        paymentsCollection.createIndex({ bookingId: 1 }, { unique: true }),
    },
    {
      label: "bookings.userId",
      run: () => bookingsCollection.createIndex({ userId: 1 }),
    },
    {
      label: "bookings.trainId",
      run: () => bookingsCollection.createIndex({ trainId: 1 }),
    },
  ];

  for (const attempt of attempts) {
    try {
      await attempt.run();
      console.log(`  ✓ index ${attempt.label}`);
    } catch (error) {
      console.warn(
        `  ! could not create index ${attempt.label}:`,
        error instanceof Error ? error.message : error
      );
    }
  }
}

async function ensureUser(user: DemoUser): Promise<string> {
  const existing = await userCollection.findOne({ email: user.email });

  if (existing) {
    if (existing.role !== user.role) {
      await userCollection.updateOne(
        { _id: existing._id },
        { $set: { role: user.role, updatedAt: new Date() } }
      );
    }
    console.log(
      `  = ${user.email} already exists (role ${user.role}, password unchanged)`
    );
    return existing._id.toHexString();
  }

  const result = await auth.api.signUpEmail({
    body: {
      name: user.name,
      email: user.email,
      password: user.password,
    },
  });

  const created = (result as { user?: { id?: string } } | null)?.user;
  const id = created?.id;
  if (!id) {
    throw new Error(`Better Auth did not return a user for ${user.email}`);
  }

  await userCollection.updateOne(
    { _id: new ObjectId(id) },
    { $set: { role: user.role, emailVerified: true } }
  );

  console.log(`  + ${user.email} created (role ${user.role})`);
  return id;
}

async function ensureTrain(train: DemoTrain, createdBy: string) {
  const existing = await trainCollection.findOne({ number: train.number });
  if (existing) {
    console.log(`  = train ${train.number} ${train.name} already exists`);
    return;
  }

  const now = new Date().toISOString();
  const document: Train = {
    _id: new ObjectId().toHexString(),
    name: train.name,
    number: train.number,
    origin: train.origin,
    destination: train.destination,
    departureTime: train.departureTime,
    arrivalTime: train.arrivalTime,
    timezone: "Asia/Dhaka",
    fare: { amountMinor: Math.round(train.fareTaka * 100), currency: "BDT" },
    capacity: 100,
    confirmedCount: 0,
    createdBy,
    createdAt: now,
    updatedAt: now,
  };

  await trainCollection.insertOne(document);
  console.log(`  + train ${train.number} ${train.name}`);
}

async function main() {
  console.log("Connecting to MongoDB...");
  await connectToMongoDB();

  console.log(`\nDemo accounts (${DEMO_USERS.length}):`);
  const ids: Record<string, string> = {};
  for (const user of DEMO_USERS) {
    ids[user.role] = await ensureUser(user);
  }
  const adminId = ids.ADMIN;

  console.log(`\nDemo trains (${DEMO_TRAINS.length}):`);
  for (const train of DEMO_TRAINS) {
    await ensureTrain(train, adminId);
  }

  console.log("\nIndexes:");
  await ensureIndexes();

  const trainCount = await trainCollection.countDocuments();
  const userCount = await userCollection.countDocuments();

  console.log(
    `\nDone. ${trainCount} trains and ${userCount} accounts in ${db.databaseName}.`
  );
  console.log("\nSign in with:");
  for (const user of DEMO_USERS) {
    console.log(`  ${user.role.padEnd(9)} ${user.email} / ${user.password}`);
  }
}

main()
  .catch((error) => {
    console.error("\nSeed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectFromMongoDB();
  });
