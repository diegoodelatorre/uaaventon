import { Op, type Transaction } from "sequelize";
import { Trip, TripPassenger } from "../models/index.js";

export const SCHEDULE_CONFLICT_WINDOW_MS = 20 * 60 * 1000;

export interface ScheduleConflictResult {
  hasConflict: boolean;
  role?: "driver" | "passenger";
}

export async function checkScheduleConflict(
  userId: number,
  targetDeparture: Date | string,
  options?: {
    transaction?: Transaction | undefined;
    excludeTripId?: number | undefined;
  }
): Promise<ScheduleConflictResult> {
  const targetMs = new Date(targetDeparture).getTime();
  const windowStart = new Date(targetMs - SCHEDULE_CONFLICT_WINDOW_MS);
  const windowEnd = new Date(targetMs + SCHEDULE_CONFLICT_WINDOW_MS);
  const transaction = options?.transaction;
  const excludeTripId = options?.excludeTripId;

  const conflictingDrivenTrip = await Trip.findOne({
    where: {
      driver_id: userId,
      is_enabled: true,
      status: { [Op.in]: ["scheduled", "in_progress"] },
      departure_datetime: { [Op.between]: [windowStart, windowEnd] },
      ...(excludeTripId !== undefined
        ? { id: { [Op.ne]: excludeTripId } }
        : {}),
    },
    attributes: ["id", "departure_datetime"],
    ...(transaction ? { transaction } : {}),
  });

  if (conflictingDrivenTrip) {
    return { hasConflict: true, role: "driver" };
  }

  const conflictingBookedTrip = await TripPassenger.findOne({
    where: {
      user_id: userId,
      request_status: "accepted",
      is_enabled: true,
      ...(excludeTripId !== undefined
        ? { trip_id: { [Op.ne]: excludeTripId } }
        : {}),
    },
    attributes: ["trip_id"],
    include: [
      {
        model: Trip,
        as: "trip",
        required: true,
        attributes: ["id", "departure_datetime"],
        where: {
          is_enabled: true,
          status: { [Op.in]: ["scheduled", "in_progress"] },
          departure_datetime: { [Op.between]: [windowStart, windowEnd] },
        },
      },
    ],
    ...(transaction ? { transaction } : {}),
  });

  if (conflictingBookedTrip) {
    return { hasConflict: true, role: "passenger" };
  }

  return { hasConflict: false };
}