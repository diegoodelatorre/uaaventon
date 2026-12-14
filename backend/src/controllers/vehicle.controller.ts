import type { Request, Response } from "express";
import { VehicleService, VehicleError } from "../services/vehicle.service.js";
import { AuthService } from "../services/auth.service.js";
import type { JwtUserPayload } from "../types/express.js";

const vehicleService = new VehicleService();
const authService = new AuthService();

export class VehicleController {
  constructor() {}

  public async registerVehicle(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const { make, model, year, color, license_plate, license_number } = req.body;

      await vehicleService.registerVehicleAndUpgradeUser({
        user_id: user.id,
        make,
        model,
        year,
        color,
        license_plate,
        license_number,
      });

      const updatedPayload: JwtUserPayload = {
        id: user.id,
        uaa_email: user.uaa_email,
        is_driver: true,
        ...(user.first_name ? { first_name: user.first_name } : {}),
        ...(user.last_name ? { last_name: user.last_name } : {}),
      };

      const token = authService.signToken(updatedPayload);

      return res.status(201).json({
        message: "Vehículo registrado y perfil actualizado a conductor",
        token,
      });
    } catch (error: unknown) {
      if (error instanceof VehicleError) {
        return res.status(error.statusCode).json({ message: error.message });
      }

      const dbErr = error as { name?: string; parent?: { code?: string } };
      if (
        dbErr?.name === "SequelizeUniqueConstraintError" ||
        dbErr?.parent?.code === "ER_DUP_ENTRY"
      ) {
        return res
          .status(409)
          .json({ message: "Esa placa ya está registrada en el sistema" });
      }

      console.error("Error en registerVehicle:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async getMyVehicles(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const vehicles = await vehicleService.getVehiclesByUser(userId);
      return res.status(200).json(vehicles);
    } catch (error) {
      console.error("Error en getMyVehicles:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }
}