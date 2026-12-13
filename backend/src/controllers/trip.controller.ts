import type { Request, Response } from "express";
import { TripService, TripError } from "../services/trip.service.js";

const tripService = new TripService();

export class TripController {
  constructor() {}

  public async publishTrip(req: Request, res: Response) {
    try {
      const driver_id = req.user?.id;
      if (!driver_id) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const user = await tripService.verifyDriverStatus(driver_id);
      if (!user || !user.is_driver) {
        return res.status(403).json({
          message: "Acceso denegado: Debes registrarte como conductor primero.",
        });
      }

      const rawVehicleId = req.body.vehicle_id;
      const hasExplicitVehicleId =
        rawVehicleId !== undefined &&
        rawVehicleId !== null &&
        rawVehicleId !== "";

      const vehicle = hasExplicitVehicleId
        ? await tripService.getVehicleByIdForDriver(
            Number(rawVehicleId),
            driver_id
          )
        : await tripService.getFirstVehicle(driver_id);

      if (!vehicle) {
        return res.status(403).json({
          message: hasExplicitVehicleId
            ? "Acceso denegado: El vehículo seleccionado no existe o no te pertenece."
            : "Acceso denegado: No tienes ningun vehiculo registrado.",
        });
      }

      await tripService.create({
        ...req.body,
        driver_id,
        vehicle_id: vehicle.id,
      });

      res.status(201).json({ message: "Viaje publicado exitosamente" });
    } catch (error: unknown) {
      if (error instanceof TripError) {
        return res.status(error.statusCode).json({ message: error.message });
      }
      console.error("Error en publishTrip:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async searchTrips(req: Request, res: Response) {
    try {
      const currentUserId = req.user?.id;
      if (!currentUserId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const origin =
        typeof req.query.origin === "string" ? req.query.origin : undefined;
      const destination =
        typeof req.query.destination === "string"
          ? req.query.destination
          : undefined;

      const rawDateFrom =
        typeof req.query.dateFrom === "string"
          ? req.query.dateFrom.trim()
          : "";
      const rawDateTo =
        typeof req.query.dateTo === "string" ? req.query.dateTo.trim() : "";
      const rawDate =
        typeof req.query.date === "string" ? req.query.date.trim() : "";

      let dateFrom: Date | undefined;
      let dateTo: Date | undefined;

      if (rawDateFrom || rawDateTo) {
        if (!rawDateFrom || !rawDateTo) {
          return res.status(400).json({
            message: "Debes proporcionar tanto dateFrom como dateTo",
          });
        }

        const parsedFrom = new Date(rawDateFrom);
        const parsedTo = new Date(rawDateTo);

        if (
          Number.isNaN(parsedFrom.getTime()) ||
          Number.isNaN(parsedTo.getTime()) ||
          parsedFrom > parsedTo
        ) {
          return res.status(400).json({ message: "Rango de fechas inválido" });
        }

        dateFrom = parsedFrom;
        dateTo = parsedTo;
      } else if (rawDate) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
          return res.status(400).json({
            message: "Formato de fecha inválido (usa YYYY-MM-DD)",
          });
        }

        const [year, month, day] = rawDate.split("-").map(Number);
        const parsedFrom = new Date(
          Date.UTC(year!, month! - 1, day!, 0, 0, 0, 0)
        );
        const parsedTo = new Date(
          Date.UTC(year!, month! - 1, day!, 23, 59, 59, 999)
        );

        if (
          parsedFrom.getUTCFullYear() !== year ||
          parsedFrom.getUTCMonth() !== month! - 1 ||
          parsedFrom.getUTCDate() !== day
        ) {
          return res.status(400).json({ message: "Fecha inválida" });
        }

        dateFrom = parsedFrom;
        dateTo = parsedTo;
      }

      const trips = await tripService.searchTrips(
        currentUserId,
        origin,
        destination,
        dateFrom,
        dateTo,
      );

      return res.status(200).json(trips);
    } catch (error) {
      console.error("Error en searchTrips:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async getTripById(req: Request, res: Response) {
    try {
      const currentUserId = req.user?.id;
      if (!currentUserId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const rawId = req.params.id;
      const tripId = Number(rawId);

      if (
        !rawId ||
        Number.isNaN(tripId) ||
        !Number.isInteger(tripId) ||
        tripId <= 0
      ) {
        return res.status(400).json({ message: "ID de viaje inválido" });
      }

      const trip = await tripService.getTripById(tripId, currentUserId);

      if (!trip) {
        return res.status(404).json({ message: "Viaje no encontrado" });
      }

      return res.status(200).json(trip);
    } catch (error) {
      console.error("Error en getTripById:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async getMyPublishedTrips(req: Request, res: Response) {
    try {
      const driverId = req.user?.id;
      if (!driverId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const trips = await tripService.getMyPublishedTrips(driverId);
      return res.status(200).json(trips);
    } catch (error) {
      console.error("Error en getMyPublishedTrips:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async completeTrip(req: Request, res: Response) {
    try {
      const driverId = req.user?.id;
      if (!driverId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const rawId = req.params.id;
      const tripId = Number(rawId);
      if (
        !rawId ||
        Number.isNaN(tripId) ||
        !Number.isInteger(tripId) ||
        tripId <= 0
      ) {
        return res.status(400).json({ message: "ID de viaje inválido" });
      }

      await tripService.completeTrip(tripId, driverId);
      return res.status(200).json({ message: "Viaje finalizado exitosamente" });
    } catch (error: unknown) {
      if (error instanceof TripError) {
        return res.status(error.statusCode).json({ message: error.message });
      }
      console.error("Error en completeTrip:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async cancelTrip(req: Request, res: Response) {
    try {
      const driverId = req.user?.id;
      if (!driverId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const rawId = req.params.id;
      const tripId = Number(rawId);
      if (
        !rawId ||
        Number.isNaN(tripId) ||
        !Number.isInteger(tripId) ||
        tripId <= 0
      ) {
        return res.status(400).json({ message: "ID de viaje inválido" });
      }

      const result = await tripService.cancelTrip(tripId, driverId);
      return res.status(200).json(result);
    } catch (error: unknown) {
      if (error instanceof TripError) {
        return res.status(error.statusCode).json({ message: error.message });
      }
      console.error("Error en cancelTrip:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }
}