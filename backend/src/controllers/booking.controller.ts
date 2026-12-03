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
    } catch (error: any) {
      if (error instanceof BookingError) {
        return res.status(error.statusCode).json({ message: error.message });
      }

      if (
        error?.name === "SequelizeUniqueConstraintError" ||
        error?.parent?.code === "ER_DUP_ENTRY"
      ) {
        return res
          .status(409)
          .json({ message: "Ya tienes un asiento reservado en este viaje" });
      }

      console.error("Error en createBooking:", error);
      res.status(500).json({ message: "Error interno del servidor" });
    }
  }
}
