import type { Request, Response, NextFunction } from "express";
import { validationResult } from "express-validator";

export const validate = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorList = errors.array();
    const firstError = errorList[0];

    res.status(400).json({
      message: firstError?.msg ?? "Datos de entrada inválidos",
      errors: errorList,
    });
    return;
  }
  next();
};