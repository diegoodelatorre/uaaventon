import { Router } from "express";
import { AuthRoutes } from "./auth.routes.js";
import { VehicleRoutes } from "./vehicle.routes.js";
import { TripRoutes } from "./trip.routes.js";
import { BookingRoutes } from "./booking.routes.js";
import { RatingRoutes } from "./rating.routes.js";

export class AppRoutes {
  static get router(): Router {
    const router = Router();

    router.use("/auth", AuthRoutes.router);
    router.use("/vehicles", VehicleRoutes.router);
    router.use("/trips", TripRoutes.router);
    router.use("/bookings", BookingRoutes.router);
    router.use("/ratings", RatingRoutes.router);
    return router;
  }
}