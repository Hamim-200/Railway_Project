import { Router } from "express";

import { requireRole } from "../../middleware/require-role.ts";
import trainController from "./train.controller.ts";

export const trainRouter = Router();

// Public train search stays open to everyone.
trainRouter.get("/", trainController.getAllTrains);

// Train details are public; the dashboard also uses this for its View screen.
trainRouter.get("/:id", trainController.getTrainById);

// PERM-007: Operator and Admin create trains. The creator is taken from the
// session and stored with the train.
trainRouter.post(
  "/",
  requireRole("OPERATOR", "ADMIN"),
  trainController.createTrain
);

// The train's creator or an Admin may update it. Capacity stays server-owned.
trainRouter.patch(
  "/:id",
  requireRole("OPERATOR", "ADMIN"),
  trainController.updateTrain
);

// Deleting a train with booking history is refused so payments and reports
// never point at a missing route.
trainRouter.delete(
  "/:id",
  requireRole("OPERATOR", "ADMIN"),
  trainController.deleteTrain
);
