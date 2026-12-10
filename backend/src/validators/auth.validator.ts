import { body } from "express-validator";

export const registerUserValidator = [
  body("first_name").notEmpty().withMessage("El nombre es obligatorio"),
  body("last_name").notEmpty().withMessage("El apellido es obligatorio"),
  body("uaa_email")
    .isEmail()
    .withMessage("Debe ser un correo válido")
    .custom((value) => {
      if (!value.endsWith("@edu.uaa.mx")) {
        throw new Error("El correo debe ser institucional (@edu.uaa.mx)");
      }
      return true;
    }),
  body("password")
    .isLength({ min: 8 })
    .withMessage("La contraseña debe tener al menos 8 caracteres"),
  body("phone_number")
    .matches(/^\d{10}$/)
    .withMessage("El número de teléfono debe tener exactamente 10 dígitos")
];

export const loginValidator = [
  body("uaa_email")
    .isEmail()
    .withMessage("Debe ser un correo válido")
    .custom((value) => {
      if (!value.endsWith("@edu.uaa.mx")) {
        throw new Error("El correo debe ser institucional (@edu.uaa.mx)");
      }
      return true;
    }),
  body("password").notEmpty().withMessage("La contraseña es obligatoria"),
];

export const updatePhoneValidator = [
  body("phone_number")
    .matches(/^\d{10}$/)
    .withMessage("El número de teléfono debe tener exactamente 10 dígitos")
];

export const verifyEmailValidator = [
  body("token")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("El token de verificación es obligatorio"),
];

export const resendVerificationValidator = [
  body("uaa_email")
    .isEmail()
    .withMessage("Debe ser un correo válido")
    .custom((value) => {
      if (!value.endsWith("@edu.uaa.mx")) {
        throw new Error("El correo debe ser institucional (@edu.uaa.mx)");
      }
      return true;
    }),
];

export const updateProfileValidator = [
  body("first_name")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("El nombre es obligatorio")
    .isLength({ max: 50 })
    .withMessage("El nombre no puede superar los 50 caracteres"),
  body("last_name")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("El apellido es obligatorio")
    .isLength({ max: 50 })
    .withMessage("El apellido no puede superar los 50 caracteres"),
  body("phone_number")
    .matches(/^\d{10}$/)
    .withMessage("El número de teléfono debe tener exactamente 10 dígitos"),
  body("license_number")
    .optional({ values: "falsy" })
    .isString()
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage("El número de licencia debe tener entre 3 y 50 caracteres"),
];