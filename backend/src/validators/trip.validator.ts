import { body } from "express-validator";

export const publishTripValidator = [
  body("origin_point")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("El punto de origen es obligatorio")
    .isLength({ max: 100 })
    .withMessage("El punto de origen no puede superar los 100 caracteres"),
  body("destination_point")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("El punto de destino es obligatorio")
    .isLength({ max: 100 })
    .withMessage("El punto de destino no puede superar los 100 caracteres"),
  body("vehicle_id")
    .optional({ values: "null" })
    .isInt({ min: 1 })
    .withMessage("El ID del vehículo es inválido"),
  body("destination_lat")
    .optional({ values: "null" })
    .isFloat({ min: -90, max: 90 })
    .withMessage("La latitud del destino debe estar entre -90 y 90"),
  body("destination_lng")
    .optional({ values: "null" })
    .isFloat({ min: -180, max: 180 })
    .withMessage("La longitud del destino debe estar entre -180 y 180"),
  body("destination_lat").custom((value, { req }) => {
    const hasLat = value !== undefined && value !== null && value !== "";
    const hasLng =
      req.body.destination_lng !== undefined &&
      req.body.destination_lng !== null &&
      req.body.destination_lng !== "";

    if (hasLat !== hasLng) {
      throw new Error(
        "Debes proporcionar tanto la latitud como la longitud del destino"
      );
    }
    return true;
  }),
  body("total_seats")
    .isInt({ min: 1, max: 8 })
    .withMessage("Los asientos deben ser entre 1 y 8"),
  body("price_per_seat")
    .isFloat({ min: 0 })
    .withMessage("El precio no puede ser negativo"),
  body("departure_datetime")
    .notEmpty()
    .withMessage("La fecha y hora de salida es obligatoria")
    .bail()
    .custom((value) => {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        throw new Error("Formato de fecha inválido");
      }
      if (date.getTime() <= Date.now()) {
        throw new Error("La fecha y hora de salida debe ser futura");
      }
      return true;
    }),
];