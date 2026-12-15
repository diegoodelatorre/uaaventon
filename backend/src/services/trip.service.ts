import { Op, type InferAttributes, type WhereOptions } from "sequelize";
import sequelize from "../conf/db.js";
import {
  Trip,
  TripPassenger,
  User,
  Vehicle,
  type ITrip,
} from "../models/index.js";
import { checkScheduleConflict } from "../utils/scheduleConflict.util.js";

const TRIP_PUBLIC_ATTRIBUTES = [
  "id",
  "driver_id",
  "vehicle_id",
  "origin_point",
  "destination_point",
  "destination_lat",
  "destination_lng",
  "total_seats",
  "available_seats",
  "price_per_seat",
  "departure_datetime",
  "status",
] as const;

const SAFE_INCLUDES = [
  {
    model: User,
    as: "driver",
    attributes: ["id", "first_name", "last_name", "driver_rating"],
  },
  {
    model: Vehicle,
    as: "vehicle",
    attributes: ["make", "model", "year", "color", "license_plate"],
  },
];

export class TripError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "TripError";
    this.statusCode = statusCode;
  }
}

export interface PublishTripInput {
  vehicle_id?: number | null | undefined;
  origin_point: string;
  destination_point: string;
  destination_lat?: number | null | undefined;
  destination_lng?: number | null | undefined;
  total_seats: number;
  price_per_seat: number;
  departure_datetime: string | Date;
}

export class TripService {
  public async verifyDriverStatus(driver_id: number): Promise<User | null> {
    return await User.findByPk(driver_id, {
      attributes: ["id", "is_driver"],
    });
  }

  public async getFirstVehicle(driver_id: number): Promise<Vehicle | null> {
    return await Vehicle.findOne({
      where: {
        user_id: driver_id,
        is_enabled: true,
      },
      attributes: ["id"],
    });
  }

  public async getVehicleByIdForDriver(
    vehicleId: number,
    driverId: number
  ): Promise<Vehicle | null> {
    return await Vehicle.findOne({
      where: {
        id: vehicleId,
        user_id: driverId,
        is_enabled: true,
      },
      attributes: ["id"],
    });
  }

  public async create(tripData: ITrip): Promise<Trip> {
    return await sequelize.transaction(async (t) => {
      const conflict = await checkScheduleConflict(
        Number(tripData.driver_id),
        tripData.departure_datetime,
        { transaction: t }
      );

      if (conflict.hasConflict) {
        const detail =
          conflict.role === "driver"
            ? "un viaje publicado"
            : "una reserva activa";
        throw new TripError(
          409,
          `Conflicto de horario: ya tienes ${detail} dentro de un rango de 20 minutos respecto a esa hora de salida.`
        );
      }

      return await Trip.create(
        {
          driver_id: Number(tripData.driver_id),
          vehicle_id: Number(tripData.vehicle_id),
          origin_point: tripData.origin_point,
          destination_point: tripData.destination_point,
          destination_lat:
            tripData.destination_lat !== undefined &&
            tripData.destination_lat !== null
              ? Number(tripData.destination_lat)
              : null,
          destination_lng:
            tripData.destination_lng !== undefined &&
            tripData.destination_lng !== null
              ? Number(tripData.destination_lng)
              : null,
          total_seats: Number(tripData.total_seats),
          available_seats: Number(tripData.total_seats),
          price_per_seat: Number(tripData.price_per_seat),
          departure_datetime: new Date(tripData.departure_datetime),
        },
        { transaction: t }
      );
    });
  }

  public async searchTrips(
    currentUserId: number,
    origin?: string | undefined,
    destination?: string | undefined,
    dateFrom?: Date | undefined,
    dateTo?: Date | undefined,
  ) {
    const now = new Date();

    if (dateFrom && dateTo && dateTo <= now) {
      return [];
    }

    const departureFilter =
      dateFrom && dateTo
        ? {
            [Op.between]: [
              dateFrom > now ? dateFrom : new Date(now.getTime() + 1),
              dateTo,
            ],
          }
        : { [Op.gt]: now };

    const whereClause: WhereOptions<InferAttributes<Trip>> = {
      is_enabled: true,
      status: "scheduled",
      available_seats: { [Op.gt]: 0 },
      departure_datetime: departureFilter,
      driver_id: { [Op.ne]: currentUserId },
    };

    if (origin && origin.trim() !== "") {
      whereClause.origin_point = { [Op.like]: `%${origin.trim()}%` };
    }

    if (destination && destination.trim() !== "") {
      whereClause.destination_point = { [Op.like]: `%${destination.trim()}%` };
    }

    const trips = await Trip.findAll({
      where: whereClause,
      attributes: [...TRIP_PUBLIC_ATTRIBUTES],
      include: SAFE_INCLUDES,
      order: [["departure_datetime", "ASC"]],
    });

    const bookedRows = await TripPassenger.findAll({
      where: {
        user_id: currentUserId,
        request_status: "accepted",
        is_enabled: true,
      },
      attributes: ["trip_id"],
    });

    const bookedIds = new Set<number>(bookedRows.map((row) => row.trip_id));

    return trips.map((trip) => ({
      ...trip.toJSON(),
      is_booked: bookedIds.has(trip.id),
    }));
  }

  public async getTripById(id: number, currentUserId: number) {
    const trip = await Trip.findOne({
      where: { id, is_enabled: true },
      attributes: [...TRIP_PUBLIC_ATTRIBUTES],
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
    });

    if (!trip) {
      return null;
    }

    const is_owner = trip.driver_id === currentUserId;

    const existingBooking = await TripPassenger.findOne({
      where: {
        trip_id: id,
        user_id: currentUserId,
        request_status: "accepted",
        is_enabled: true,
      },
    });

    const is_booked = Boolean(existingBooking);

    const plain = trip.toJSON() as Record<string, unknown> & {
      driver?: {
        id: number;
        first_name: string;
        last_name: string;
        driver_rating: number;
        phone_number?: string | null | undefined;
      };
    };

    if (!is_booked && !is_owner && plain.driver) {
      delete plain.driver.phone_number;
    }

    return {
      ...plain,
      is_owner,
      is_booked,
    };
  }

  public async getMyPublishedTrips(driverId: number): Promise<Trip[]> {
    return await Trip.findAll({
      where: {
        driver_id: driverId,
        is_enabled: true,
      },
      attributes: [...TRIP_PUBLIC_ATTRIBUTES],
      include: [
        {
          model: Vehicle,
          as: "vehicle",
          attributes: ["make", "model", "year", "color", "license_plate"],
        },
        {
          model: TripPassenger,
          as: "passengers",
          where: {
            request_status: "accepted",
            is_enabled: true,
          },
          required: false,
          attributes: ["trip_id", "user_id", "request_status"],
          include: [
            {
              model: User,
              as: "passenger",
              attributes: [
                "id",
                "first_name",
                "last_name",
                "passenger_rating",
                "phone_number",
              ],
            },
          ],
        },
      ],
      order: [["departure_datetime", "DESC"]],
    });
  }

  public async completeTrip(tripId: number, driverId: number): Promise<void> {
    const trip = await Trip.findByPk(tripId);

    if (!trip || !trip.is_enabled) {
      throw new TripError(404, "Viaje no encontrado");
    }

    if (trip.driver_id !== driverId) {
      throw new TripError(403, "No tienes permiso para finalizar este viaje");
    }

    if (trip.status !== "scheduled" && trip.status !== "in_progress") {
      throw new TripError(
        409,
        "Este viaje no puede finalizarse en su estado actual"
      );
    }

    const minCompleteTime =
      new Date(trip.departure_datetime).getTime() + 20 * 60 * 1000;
    if (Date.now() < minCompleteTime) {
      throw new TripError(
        409,
        "Solo puedes finalizar el viaje después de 20 minutos de la hora de salida"
      );
    }

    await trip.update({ status: "completed" });
  }

  public async cancelTrip(
    tripId: number,
    driverId: number
  ): Promise<{ message: string; penalty_applied: boolean }> {
    return await sequelize.transaction(async (t) => {
      const trip = await Trip.findByPk(tripId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!trip || !trip.is_enabled) {
        throw new TripError(404, "Viaje no encontrado");
      }

      if (trip.driver_id !== driverId) {
        throw new TripError(403, "No tienes permiso para cancelar este viaje");
      }

      if (trip.status !== "scheduled") {
        throw new TripError(409, "Solo se pueden cancelar viajes programados");
      }

      await trip.update({ status: "canceled" }, { transaction: t });

      const msUntilDeparture =
        new Date(trip.departure_datetime).getTime() - Date.now();
      const twoHoursMs = 2 * 60 * 60 * 1000;

      if (msUntilDeparture < twoHoursMs) {
        const driver = await User.findByPk(driverId, {
          transaction: t,
          lock: t.LOCK.UPDATE,
        });

        if (driver) {
          const penalizedRating = Number(
            Math.max(0, Number(driver.driver_rating) - 0.5).toFixed(2)
          );
          await driver.update(
            { driver_rating: penalizedRating },
            { transaction: t }
          );
        }

        return {
          message:
            "Viaje cancelado. Se aplicó una penalización de 0.5 estrellas por cancelar con menos de 2 horas de anticipación.",
          penalty_applied: true,
        };
      }

      return {
        message: "Viaje cancelado exitosamente",
        penalty_applied: false,
      };
    });
  }

  public async publishTrip(
    driverId: number,
    input: PublishTripInput
  ): Promise<Trip> {
    const user = await this.verifyDriverStatus(driverId);
    if (!user || !user.is_driver) {
      throw new TripError(
        403,
        "Acceso denegado: Debes registrarte como conductor primero."
      );
    }

    const hasExplicitVehicleId =
      input.vehicle_id !== undefined && input.vehicle_id !== null;

    const vehicle = hasExplicitVehicleId
      ? await this.getVehicleByIdForDriver(Number(input.vehicle_id), driverId)
      : await this.getFirstVehicle(driverId);

    if (!vehicle) {
      throw new TripError(
        403,
        hasExplicitVehicleId
          ? "Acceso denegado: El vehículo seleccionado no existe o no te pertenece."
          : "Acceso denegado: No tienes ningún vehículo registrado."
      );
    }

    return await this.create({
      driver_id: driverId,
      vehicle_id: vehicle.id,
      origin_point: input.origin_point,
      destination_point: input.destination_point,
      destination_lat: input.destination_lat ?? null,
      destination_lng: input.destination_lng ?? null,
      total_seats: input.total_seats,
      price_per_seat: input.price_per_seat,
      departure_datetime: input.departure_datetime,
    });
  }
}