import { Router } from "express";
import { TripController } from "../controllers/trip.controller.js";
import { publishTripValidator } from "../validators/trip.validator.js";
import { validate } from "../middlewares/validateData.js";
import { verifyToken, requireDriver } from "../middlewares/auth.middleware.js";

const tripController = new TripController();

export class TripRoutes {
  static get router(): Router {
    const router = Router();

    router.get("/", verifyToken, tripController.searchTrips);

    router.get("/:id", verifyToken, tripController.getTripById);

    router.post(
      "/",
      verifyToken,
      requireDriver,
      publishTripValidator,
      validate,
      tripController.publishTrip,
    );

    return router;
  }
}