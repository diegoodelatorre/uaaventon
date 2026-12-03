import { Router } from "express";
import { VehicleController } from "../controllers/vehicle.controller.js";
import { registerVehicleValidator } from "../validators/vehicle.validator.js";
import { validate } from "../middlewares/validateData.js";
import { verifyToken } from "../middlewares/auth.middleware.js";

const vehicleController = new VehicleController();

export class VehicleRoutes {
  static get router(): Router {
    const router = Router();

    router.get(
      "/", 
      verifyToken, 
      vehicleController.getMyVehicles
    );

    router.post(
      "/",
      verifyToken,
      registerVehicleValidator,
      validate,
      vehicleController.registerVehicle,
    );

    return router;
  }
}