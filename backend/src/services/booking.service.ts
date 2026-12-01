import sequelize from "../conf/db.js";
import { Trip, TripPassenger } from "../models/index.js";

export class BookingError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "BookingError";
    this.statusCode = statusCode;
  }
}

export class BookingService {
  public async bookSeat(tripId: number, userId: number): Promise<boolean> {
    return await sequelize.transaction(async (t) => {
      const trip = await Trip.findByPk(tripId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!trip) {
        throw new BookingError(404, "Viaje no encontrado");
      }

      if (
        !trip.is_enabled ||
        trip.status !== "scheduled" ||
        new Date(trip.departure_datetime) <= new Date()
      ) {
        throw new BookingError(
          400,
          "Este viaje ya no está disponible para reservas"
        );
      }

      if (trip.driver_id === userId) {
        throw new BookingError(
          403,
          "No puedes reservar un lugar en tu propio viaje"
        );
      }

      if (trip.available_seats <= 0) {
        throw new BookingError(409, "Viaje lleno: ya no hay asientos disponibles");
      }

      const existingBooking = await TripPassenger.findOne({
        where: { trip_id: tripId, user_id: userId },
        transaction: t,
      });
      if (existingBooking) {
        throw new BookingError(409, "Ya tienes un asiento reservado en este viaje");
      }

      await TripPassenger.create(
        {
          trip_id: tripId,
          user_id: userId,
          request_status: "accepted",
        },
        { transaction: t }
      );

      await trip.decrement("available_seats", { by: 1, transaction: t });

      return true;
    });
  }
}
