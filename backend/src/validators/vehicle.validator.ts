import { body } from "express-validator";

export const registerVehicleValidator = [
  body("make")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("La marca es obligatoria")
    .isLength({ max: 50 })
    .withMessage("La marca no puede superar los 50 caracteres"),
  body("model")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("El modelo es obligatorio")
    .isLength({ max: 50 })
    .withMessage("El modelo no puede superar los 50 caracteres"),
  body("year")
    .isInt({ min: 1990, max: new Date().getFullYear() + 1 })
    .withMessage("Año de vehículo inválido"),
  body("color")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("El color es obligatorio")
    .isLength({ max: 30 })
    .withMessage("El color no puede superar los 30 caracteres"),
  body("license_plate")
    .isString()
    .trim()
    .matches(/^[A-Z0-9-]{5,10}$/i)
    .withMessage("Formato de placa inválido")
    .toUpperCase(),
  body("license_number")
    .optional({ values: "falsy" })
    .isString()
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage("El número de licencia debe tener entre 3 y 50 caracteres"),
];