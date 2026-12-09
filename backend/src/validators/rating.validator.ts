import { body } from "express-validator";

export const createRatingValidator = [
  body("score")
    .isInt({ min: 1, max: 5 })
    .withMessage("La calificación debe ser un número entero entre 1 y 5"),
];