import { body } from "express-validator";

export const createBookingValidator = [
  body("trip_id").isInt({ min: 1 }).withMessage("El ID del viaje es inválido"),
];
