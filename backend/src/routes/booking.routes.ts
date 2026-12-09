import { Router } from "express";
import { BookingController } from "../controllers/booking.controller.js";
import { createBookingValidator } from "../validators/booking.validator.js";
import { validate } from "../middlewares/validateData.js";
import { verifyToken } from "../middlewares/auth.middleware.js";

const bookingController = new BookingController();

export class BookingRoutes {
  static get router(): Router {
    const router = Router();

    router.get("/my-bookings", verifyToken, bookingController.getMyBookings);

    router.post(
      "/",
      verifyToken,
      createBookingValidator,
      validate,
      bookingController.createBooking,
    );

    router.delete("/:tripId", verifyToken, bookingController.cancelBooking);

    return router;
  }
}