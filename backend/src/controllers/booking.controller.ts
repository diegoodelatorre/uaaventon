import type { Request, Response } from "express";
import { BookingService, BookingError } from "../services/booking.service.js";

const bookingService = new BookingService();

export class BookingController {
  constructor() {}

  public async createBooking(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      await bookingService.bookSeat(Number(req.body.trip_id), userId);

      res.status(201).json({ message: "Asiento reservado exitosamente" });
    } catch (error: unknown) {
      if (error instanceof BookingError) {
        return res.status(error.statusCode).json({ message: error.message });
      }

      const dbErr = error as { name?: string; parent?: { code?: string } };
      if (
        dbErr?.name === "SequelizeUniqueConstraintError" ||
        dbErr?.parent?.code === "ER_DUP_ENTRY"
      ) {
        return res
          .status(409)
          .json({ message: "Ya tienes un asiento reservado en este viaje" });
      }

      console.error("Error en createBooking:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async getMyBookings(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const bookings = await bookingService.getMyBookings(userId);
      return res.status(200).json(bookings);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async cancelBooking(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: "Usuario no autenticado" });
      }

      const rawTripId = req.params.tripId;
      const tripId = Number(rawTripId);

      if (
        !rawTripId ||
        Number.isNaN(tripId) ||
        !Number.isInteger(tripId) ||
        tripId <= 0
      ) {
        return res.status(400).json({ message: "ID de viaje inválido" });
      }

      const result = await bookingService.cancelBooking(tripId, userId);
      return res.status(200).json(result);
    } catch (error: unknown) {
      if (error instanceof BookingError) {
        return res.status(error.statusCode).json({ message: error.message });
      }

      console.error(error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }
}