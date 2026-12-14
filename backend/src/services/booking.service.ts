import sequelize from "../conf/db.js";
import { Trip, TripPassenger, User, Vehicle } from "../models/index.js";
import { checkScheduleConflict } from "../utils/scheduleConflict.util.js";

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

      if (!trip || !trip.is_enabled) {
        throw new BookingError(404, "Viaje no encontrado");
      }

      if (
        trip.status !== "scheduled" ||
        new Date(trip.departure_datetime) <= new Date()
      ) {
        throw new BookingError(
          409,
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
        throw new BookingError(
          409,
          "Viaje lleno: ya no hay asientos disponibles"
        );
      }

      const existingBooking = await TripPassenger.findOne({
        where: { trip_id: tripId, user_id: userId },
        transaction: t,
      });

      if (existingBooking?.request_status === "accepted") {
        throw new BookingError(
          409,
          "Ya tienes un asiento reservado en este viaje"
        );
      }

      const conflict = await checkScheduleConflict(
        userId,
        trip.departure_datetime,
        { transaction: t, excludeTripId: tripId }
      );

      if (conflict.hasConflict) {
        const detail =
          conflict.role === "driver"
            ? "un viaje publicado"
            : "una reserva activa";
        throw new BookingError(
          409,
          `Conflicto de horario: ya tienes ${detail} dentro de un rango de 20 minutos respecto a la salida de este viaje.`
        );
      }

      if (existingBooking) {
        await existingBooking.update(
          { request_status: "accepted", is_enabled: true },
          { transaction: t }
        );
      } else {
        await TripPassenger.create(
          {
            trip_id: tripId,
            user_id: userId,
            request_status: "accepted",
          },
          { transaction: t }
        );
      }

      await trip.decrement("available_seats", { by: 1, transaction: t });

      return true;
    });
  }

  public async getMyBookings(userId: number): Promise<TripPassenger[]> {
    return await TripPassenger.findAll({
      where: {
        user_id: userId,
        is_enabled: true,
      },
      attributes: ["trip_id", "user_id", "request_status", "created_at"],
      include: [
        {
          model: Trip,
          as: "trip",
          attributes: [
            "id",
            "driver_id",
            "vehicle_id",
            "origin_point",
            "destination_point",
            "total_seats",
            "available_seats",
            "price_per_seat",
            "departure_datetime",
            "status",
          ],
          include: [
            {
              model: User,
              as: "driver",
              attributes: [
                "id",
                "first_name",
                "last_name",
                "driver_rating",
                "phone_number",
              ],
            },
            {
              model: Vehicle,
              as: "vehicle",
              attributes: ["make", "model", "year", "color", "license_plate"],
            },
          ],
        },
      ],
      order: [[{ model: Trip, as: "trip" }, "departure_datetime", "DESC"]],
    });
  }

  public async cancelBooking(
    tripId: number,
    userId: number,
  ): Promise<{ message: string; penalty_applied: boolean }> {
    return await sequelize.transaction(async (t) => {
      if (!Number.isInteger(tripId) || tripId <= 0) {
        throw new BookingError(400, "ID de viaje inválido");
      }

      const booking = await TripPassenger.findOne({
        where: {
          trip_id: tripId,
          user_id: userId,
          request_status: "accepted",
        },
        transaction: t,
      });

      if (!booking) {
        throw new BookingError(404, "Reserva no encontrada");
      }

      const trip = await Trip.findByPk(tripId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!trip || !trip.is_enabled || trip.status !== "scheduled") {
        throw new BookingError(
          409,
          "No puedes cancelar una reserva de un viaje que ya inició, finalizó o fue cancelado"
        );
      }

      const departureTime = new Date(trip.departure_datetime).getTime();
      const now = Date.now();

      if (departureTime <= now) {
        throw new BookingError(
          409,
          "No puedes cancelar una reserva después de la hora de salida"
        );
      }

      await booking.update({ request_status: "canceled" }, { transaction: t });

      const updatedSeats = Math.min(trip.total_seats, trip.available_seats + 1);
      await trip.update({ available_seats: updatedSeats }, { transaction: t });

      const msUntilDeparture = departureTime - now;
      let penalty_applied = false;

      if (msUntilDeparture < 2 * 60 * 60 * 1000) {
        const user = await User.findByPk(userId, {
          transaction: t,
          lock: t.LOCK.UPDATE,
        });

        if (user) {
          const newRating = Number(
            Math.max(0, Number(user.passenger_rating) - 0.5).toFixed(2)
          );
          await user.update(
            { passenger_rating: newRating },
            { transaction: t }
          );
        }

        penalty_applied = true;
      }

      return {
        message: penalty_applied
          ? "Reserva cancelada. Se aplicó una penalización de 0.5 estrellas por cancelar con menos de 2 horas de anticipación."
          : "Reserva cancelada exitosamente",
        penalty_applied,
      };
    });
  }
}