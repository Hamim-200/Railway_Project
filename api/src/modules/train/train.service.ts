import { ObjectId, type Filter } from "mongodb";

import type { Role } from "../../lib/roles.ts";
import { bookingsCollection } from "../booking/booking.model.ts";
import { trainCollection, type NewTrain, type Train } from "./train.model.ts";

export type TrainFilter = {
  origin?: string;
  destination?: string;
};

export interface TrainActor {
  userId: string;
  role: Role;
}

export type TrainUpdateResult =
  | { status: "updated"; train: Train }
  | { status: "not_found" }
  | { status: "forbidden" };

export type TrainDeleteResult =
  | { status: "deleted" }
  | { status: "not_found" }
  | { status: "forbidden" }
  | { status: "has_bookings" };

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const loadTrains = async (filter?: TrainFilter): Promise<Train[]> => {
  const query: Filter<Train> = {};

  // Basic route search: case-insensitive partial station names. Dated-service
  // matching stays deferred under DAMB-001.
  if (filter?.origin) {
    query.origin = {
      $regex: escapeRegex(filter.origin),
      $options: "i",
    };
  }
  if (filter?.destination) {
    query.destination = {
      $regex: escapeRegex(filter.destination),
      $options: "i",
    };
  }

  // `createdBy` is internal ownership metadata and is not part of the public
  // train search response.
  return trainCollection.find(query, { projection: { createdBy: 0 } }).toArray();
};

const loadTrainById = (trainId: string): Promise<Train | null> => {
  if (!ObjectId.isValid(trainId)) {
    return Promise.resolve(null);
  }

  return trainCollection.findOne({ _id: trainId });
};

const canManage = (train: Train, actor: TrainActor) =>
  actor.role === "ADMIN" || train.createdBy === actor.userId;

const createTrain = async (
  input: NewTrain,
  createdBy: string
): Promise<Train> => {
  const now = new Date().toISOString();
  const train: Train = {
    _id: new ObjectId().toHexString(),
    ...input,
    timezone: "Asia/Dhaka",
    capacity: 100,
    confirmedCount: 0,
    createdBy,
    createdAt: now,
    updatedAt: now,
  };

  await trainCollection.insertOne(train);
  return train;
};

const updateTrain = async (
  trainId: string,
  input: NewTrain,
  actor: TrainActor
): Promise<TrainUpdateResult> => {
  if (!ObjectId.isValid(trainId)) {
    return { status: "not_found" };
  }

  const existing = await trainCollection.findOne({ _id: trainId });
  if (!existing) {
    return { status: "not_found" };
  }

  if (!canManage(existing, actor)) {
    return { status: "forbidden" };
  }

  const updatedAt = new Date().toISOString();
  await trainCollection.updateOne(
    { _id: trainId },
    {
      $set: {
        ...input,
        updatedAt,
      },
    }
  );

  return {
    status: "updated",
    train: { ...existing, ...input, updatedAt },
  };
};

const deleteTrain = async (
  trainId: string,
  actor: TrainActor
): Promise<TrainDeleteResult> => {
  if (!ObjectId.isValid(trainId)) {
    return { status: "not_found" };
  }

  const existing = await trainCollection.findOne({ _id: trainId });
  if (!existing) {
    return { status: "not_found" };
  }

  if (!canManage(existing, actor)) {
    return { status: "forbidden" };
  }

  // Removing a train with booking history would orphan payments and reports.
  const bookingCount = await bookingsCollection.countDocuments({
    trainId: new ObjectId(trainId),
  });
  if (bookingCount > 0) {
    return { status: "has_bookings" };
  }

  await trainCollection.deleteOne({ _id: trainId });
  return { status: "deleted" };
};

export default {
  loadTrains,
  loadTrainById,
  createTrain,
  updateTrain,
  deleteTrain,
};
