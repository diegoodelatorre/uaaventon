import { Router } from "express";
import { AuthController } from "../controllers/auth.controller.js";
import {
  registerUserValidator,
  loginValidator,
  updatePhoneValidator,
  verifyEmailValidator,
  resendVerificationValidator,
  updateProfileValidator,
} from "../validators/auth.validator.js";
import { validate } from "../middlewares/validateData.js";
import { verifyToken, requireDriver } from "../middlewares/auth.middleware.js";
import { authRateLimiter } from "../middlewares/rateLimit.middleware.js";

const authController = new AuthController();

export class AuthRoutes {
  static get router(): Router {
    const router = Router();

    router.post(
      "/register",
      authRateLimiter,
      registerUserValidator,
      validate,
      authController.registerUser
    );

    router.post(
      "/login",
      authRateLimiter,
      loginValidator,
      validate,
      authController.loginUser
    );

    router.get("/me", verifyToken, authController.getProfile);

    router.patch(
      "/phone",
      verifyToken,
      updatePhoneValidator,
      validate,
      authController.updatePhone
    );

    router.patch(
      "/profile",
      verifyToken,
      updateProfileValidator,
      validate,
      authController.updateProfile
    );

    router.get("/driver-check", verifyToken, requireDriver, (req, res) => {
      res.status(200).json({
        message: "Acceso de conductor verificado",
        user: req.user,
      });
    });

    router.post(
      "/verify-email",
      authRateLimiter,
      verifyEmailValidator,
      validate,
      authController.verifyEmail
    );

    router.post(
      "/resend-verification",
      authRateLimiter,
      resendVerificationValidator,
      validate,
      authController.resendVerification
    );

    return router;
  }
}