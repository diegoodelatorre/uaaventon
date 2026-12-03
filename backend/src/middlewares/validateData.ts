import type { Request, Response, NextFunction } from "express";
import { validationResult } from "express-validator";

export const validate = (req: Request, res: Response, next: NextFunction): void => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const firstError = errors.array()[0] as any;
    
    res.status(400).json({ 
      message: firstError.msg,
      errors: errors.array() 
    });
    return;
  }
  next();
};