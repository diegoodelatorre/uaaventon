import { Op, type InferAttributes, type WhereOptions } from "sequelize";
import { Trip, TripPassenger, User, Vehicle, type ITrip } from "../models/index.js";

const TRIP_PUBLIC_ATTRIBUTES = [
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

  public async create(tripData: ITrip): Promise<Trip> {
    const formattedDate =
      typeof tripData.departure_datetime === "string"
        ? tripData.departure_datetime.replace("T", " ")
        : tripData.departure_datetime;

    return await Trip.create({
      driver_id: Number(tripData.driver_id),
      vehicle_id: Number(tripData.vehicle_id),
      origin_point: tripData.origin_point,
      destination_point: tripData.destination_point,
      total_seats: Number(tripData.total_seats),
      available_seats: Number(tripData.available_seats ?? tripData.total_seats),
      price_per_seat: Number(tripData.price_per_seat),
      departure_datetime: formattedDate,
    });
  }

  public async searchTrips(
    currentUserId: number,
    origin?: string | undefined,
    destination?: string | undefined,
  ) {
    const whereClause: WhereOptions<InferAttributes<Trip>> = {
      is_enabled: true,
      status: "scheduled",
      available_seats: { [Op.gt]: 0 },
      departure_datetime: { [Op.gt]: new Date() },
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
    const trip = await Trip.findByPk(id, {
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
}