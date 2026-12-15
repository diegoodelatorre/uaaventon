import { Router } from "express";
import { TripController } from "../controllers/trip.controller.js";
import { RatingController } from "../controllers/rating.controller.js";
import { publishTripValidator } from "../validators/trip.validator.js";
import {
  createRatingValidator,
  ratePassengerValidator,
} from "../validators/rating.validator.js";
import { validate } from "../middlewares/validateData.js";
import { verifyToken, requireDriver } from "../middlewares/auth.middleware.js";

const tripController = new TripController();
const ratingController = new RatingController();

export class TripRoutes {
  static get router(): Router {
    const router = Router();

    router.get("/", verifyToken, tripController.searchTrips);

    router.get(
      "/my-trips",
      verifyToken,
      requireDriver,
      tripController.getMyPublishedTrips
    );

    router.get("/:id", verifyToken, tripController.getTripById);

    router.post(
      "/",
      verifyToken,
      requireDriver,
      publishTripValidator,
      validate,
      tripController.publishTrip
    );

    router.patch(
      "/:id/complete",
      verifyToken,
      requireDriver,
      tripController.completeTrip
    );

    router.patch(
      "/:id/cancel",
      verifyToken,
      requireDriver,
      tripController.cancelTrip
    );

    router.post(
      "/:id/rate",
      verifyToken,
      createRatingValidator,
      validate,
      ratingController.rateDriver
    );

    router.post(
      "/:id/rate-passenger",
      verifyToken,
      requireDriver,
      ratePassengerValidator,
      validate,
      ratingController.ratePassenger
    );

    return router;
  }
}