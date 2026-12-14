import { body } from "express-validator";

const institutionalEmailRule = () =>
  body("uaa_email")
    .isString()
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Debe ser un correo válido")
    .isLength({ max: 100 })
    .withMessage("El correo no puede superar los 100 caracteres")
    .custom((value: string) => {
      if (!value.endsWith("@edu.uaa.mx")) {
        throw new Error("El correo debe ser institucional (@edu.uaa.mx)");
      }
      return true;
    });

export const registerUserValidator = [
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
  institutionalEmailRule(),
  body("password")
    .isString()
    .isLength({ min: 8, max: 128 })
    .withMessage("La contraseña debe tener entre 8 y 128 caracteres"),
  body("phone_number")
    .isString()
    .trim()
    .matches(/^\d{10}$/)
    .withMessage("El número de teléfono debe tener exactamente 10 dígitos"),
];

export const loginValidator = [
  institutionalEmailRule(),
  body("password")
    .isString()
    .notEmpty()
    .withMessage("La contraseña es obligatoria"),
];

export const updatePhoneValidator = [
  body("phone_number")
    .isString()
    .trim()
    .matches(/^\d{10}$/)
    .withMessage("El número de teléfono debe tener exactamente 10 dígitos"),
];

export const verifyEmailValidator = [
  body("token")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("El token de verificación es obligatorio"),
];

export const resendVerificationValidator = [institutionalEmailRule()];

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
    .isString()
    .trim()
    .matches(/^\d{10}$/)
    .withMessage("El número de teléfono debe tener exactamente 10 dígitos"),
  body("license_number")
    .optional({ values: "falsy" })
    .isString()
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage("El número de licencia debe tener entre 3 y 50 caracteres"),
];