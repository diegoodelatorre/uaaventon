import { Op, type InferAttributes, type WhereOptions } from "sequelize";
import { Trip, User, Vehicle, type ITrip } from "../models/index.js";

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
    origin?: string | undefined,
    destination?: string | undefined,
  ): Promise<Trip[]> {
    const whereClause: WhereOptions<InferAttributes<Trip>> = {
      is_enabled: true,
      status: "scheduled",
      available_seats: { [Op.gt]: 0 },
      departure_datetime: { [Op.gt]: new Date() },
    };

    if (origin && origin.trim() !== "") {
      whereClause.origin_point = { [Op.like]: `%${origin.trim()}%` };
    }

    if (destination && destination.trim() !== "") {
      whereClause.destination_point = { [Op.like]: `%${destination.trim()}%` };
    }

    return await Trip.findAll({
      where: whereClause,
      attributes: [...TRIP_PUBLIC_ATTRIBUTES],
      include: SAFE_INCLUDES,
      order: [["departure_datetime", "ASC"]],
    });
  }

  public async getTripById(id: number): Promise<Trip | null> {
    return await Trip.findByPk(id, {
      attributes: [...TRIP_PUBLIC_ATTRIBUTES],
      include: SAFE_INCLUDES,
    });
  }
}