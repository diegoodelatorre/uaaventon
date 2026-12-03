import { body } from "express-validator";

export const publishTripValidator = [
  body("origin_point")
    .notEmpty()
    .withMessage("El punto de origen es obligatorio"),
  body("destination_point")
    .notEmpty()
    .withMessage("El punto de destino es obligatorio"),
  body("total_seats")
    .isInt({ min: 1, max: 8 })
    .withMessage("Los asientos deben ser entre 1 y 8"),
  body("price_per_seat")
    .isFloat({ min: 0 })
    .withMessage("El precio no puede ser negativo"),
  body("departure_datetime")
    .notEmpty()
    .withMessage("La fecha y hora de salida es obligatoria"),
  body("departure_datetime")
    .notEmpty().withMessage("La fecha de salida es obligatoria")
    .custom((value) => {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        throw new Error("Formato de fecha inválido");
      }
      if (date.getTime() <= Date.now()) {
        throw new Error("La fecha y hora de salida debe ser futura");
      }
      return true;
    })
];