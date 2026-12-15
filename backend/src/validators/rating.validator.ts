import { body } from "express-validator";

export const createRatingValidator = [
  body("score")
    .isInt({ min: 1, max: 5 })
    .withMessage("La calificación debe ser un número entero entre 1 y 5"),
];

export const ratePassengerValidator = [
  body("passenger_id")
    .isInt({ min: 1 })
    .withMessage("El ID del pasajero es inválido"),
  body("score")
    .isInt({ min: 1, max: 5 })
    .withMessage("La calificación debe ser un número entero entre 1 y 5"),
];