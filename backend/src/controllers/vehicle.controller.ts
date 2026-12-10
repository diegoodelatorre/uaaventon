import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { VehicleService, VehicleError } from "../services/vehicle.service.js";
import type { JwtUserPayload } from "../types/express.js";

const vehicleService = new VehicleService();

export class VehicleController {
  constructor() {}

  public async registerVehicle(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      await vehicleService.registerVehicleAndUpgradeUser({
        ...req.body,
        user_id: user.id,
      });

      const secret = process.env.JWT_SECRET;
      if (!secret) {
        return res.status(500).json({ message: "Error de configuración JWT" });
      }

      const updatedPayload: JwtUserPayload = {
        id: user.id,
        uaa_email: user.uaa_email,
        is_driver: true,
        ...(user.first_name ? { first_name: user.first_name } : {}),
        ...(user.last_name ? { last_name: user.last_name } : {}),
      };

      const token = jwt.sign(updatedPayload, secret, { expiresIn: "24h" });

      res.status(201).json({
        message: "Vehículo registrado y perfil actualizado a conductor",
        token,
      });
    } catch (error: any) {
      if (error instanceof VehicleError) {
        return res.status(error.statusCode).json({ message: error.message });
      }
      if (
        error?.name === "SequelizeUniqueConstraintError" ||
        error?.parent?.code === "ER_DUP_ENTRY"
      ) {
        return res
          .status(400)
          .json({ message: "Esa placa ya está registrada en el sistema" });
      }
      console.error("Error en registerVehicle:", error);
      res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async getMyVehicles(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const vehicles = await vehicleService.getVehiclesByUser(userId);
      res.status(200).json(vehicles);
    } catch (error) {
      console.error("Error en getMyVehicles:", error);
      res.status(500).json({ message: "Error interno del servidor" });
    }
  }
}