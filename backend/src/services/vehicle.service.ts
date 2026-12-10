import sequelize from "../conf/db.js";
import { Vehicle, User, type IVehicle } from "../models/index.js";

export class VehicleError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "VehicleError";
    this.statusCode = statusCode;
  }
}

export class VehicleService {
  public async registerVehicleAndUpgradeUser(
    vehicleData: IVehicle
  ): Promise<boolean> {
    return await sequelize.transaction(async (t) => {
      const userId = Number(vehicleData.user_id);
      const user = await User.findByPk(userId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!user) {
        throw new VehicleError(404, "Usuario no encontrado");
      }

      const existingLicense = user.license_number?.trim() || null;
      const incomingLicense = vehicleData.license_number?.trim() || null;

      if (!existingLicense && !incomingLicense) {
        throw new VehicleError(
          400,
          "El número de licencia es obligatorio para registrar tu primer vehículo"
        );
      }

      await Vehicle.create(
        {
          user_id: userId,
          make: vehicleData.make,
          model: vehicleData.model,
          year: Number(vehicleData.year),
          color: vehicleData.color,
          license_plate: vehicleData.license_plate,
        },
        { transaction: t }
      );

      await user.update(
        {
          is_driver: true,
          ...(incomingLicense ? { license_number: incomingLicense } : {}),
        },
        { transaction: t }
      );

      return true;
    });
  }

  public async getVehiclesByUser(userId: number): Promise<Vehicle[]> {
    return await Vehicle.findAll({
      where: {
        user_id: userId,
        is_enabled: true,
      },
      attributes: ["id", "make", "model", "year", "color", "license_plate"],
      order: [["created_at", "DESC"]],
    });
  }
}