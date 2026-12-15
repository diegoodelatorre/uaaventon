import type { Request, Response } from "express";
import { RatingService, RatingError } from "../services/rating.service.js";

const ratingService = new RatingService();

function parsePositiveInt(raw: unknown): number | null {
  if (typeof raw !== "string" || !raw) return null;
  const parsed = Number(raw);
  if (Number.isNaN(parsed) || !Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

export class RatingController {
  constructor() {}

  public async rateDriver(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const tripId = parsePositiveInt(req.params.id);
      if (tripId === null) {
        return res.status(400).json({ message: "ID de viaje inválido" });
      }

      const driver_rating = await ratingService.rateDriver(
        tripId,
        userId,
        Number(req.body.score)
      );

      return res.status(201).json({
        message: "Calificación registrada exitosamente",
        driver_rating,
      });
    } catch (error: unknown) {
      if (error instanceof RatingError) {
        return res.status(error.statusCode).json({ message: error.message });
      }

      const dbErr = error as { name?: string; parent?: { code?: string } };
      if (
        dbErr?.name === "SequelizeUniqueConstraintError" ||
        dbErr?.parent?.code === "ER_DUP_ENTRY"
      ) {
        return res
          .status(409)
          .json({ message: "Ya has calificado al conductor de este viaje" });
      }

      console.error("Error en rateDriver:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async ratePassenger(req: Request, res: Response) {
    try {
      const driverId = req.user?.id;
      if (!driverId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const tripId = parsePositiveInt(req.params.id);
      if (tripId === null) {
        return res.status(400).json({ message: "ID de viaje inválido" });
      }

      const passenger_rating = await ratingService.ratePassenger(
        tripId,
        driverId,
        Number(req.body.passenger_id),
        Number(req.body.score)
      );

      return res.status(201).json({
        message: "Calificación al pasajero registrada exitosamente",
        passenger_rating,
      });
    } catch (error: unknown) {
      if (error instanceof RatingError) {
        return res.status(error.statusCode).json({ message: error.message });
      }

      const dbErr = error as { name?: string; parent?: { code?: string } };
      if (
        dbErr?.name === "SequelizeUniqueConstraintError" ||
        dbErr?.parent?.code === "ER_DUP_ENTRY"
      ) {
        return res
          .status(409)
          .json({ message: "Ya has calificado a este pasajero en este viaje" });
      }

      console.error("Error en ratePassenger:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async getMyGivenRatings(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const ratings = await ratingService.getMyGivenRatings(userId);
      return res.status(200).json(ratings);
    } catch (error) {
      console.error("Error en getMyGivenRatings:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }
}