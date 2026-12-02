import {
  DataTypes,
  Model,
  type InferAttributes,
  type InferCreationAttributes,
  type CreationOptional,
} from "sequelize";
import sequelize from "../conf/db.js";

export interface ITripPassenger {
  trip_id: number;
  user_id: number;
  request_status?: "pending" | "accepted" | "rejected" | "canceled" | undefined;
  is_enabled?: boolean | undefined;
  created_at?: Date | undefined;
  updated_at?: Date | undefined;
}

export class TripPassenger extends Model<
  InferAttributes<TripPassenger>,
  InferCreationAttributes<TripPassenger>
> {
  declare trip_id: number;
  declare user_id: number;
  declare request_status: CreationOptional<
    "pending" | "accepted" | "rejected" | "canceled"
  >;
  declare is_enabled: CreationOptional<boolean>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

TripPassenger.init(
  {
    trip_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false,
    },
    user_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false,
    },
    request_status: {
      type: DataTypes.ENUM("pending", "accepted", "rejected", "canceled"),
      defaultValue: "pending",
    },
    is_enabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    created_at: DataTypes.DATE,
    updated_at: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: "trip_passengers",
    modelName: "TripPassenger",
    timestamps: true,
    underscored: true,
  }
);

export default TripPassenger;
