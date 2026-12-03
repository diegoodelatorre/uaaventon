import {
  DataTypes,
  Model,
  type InferAttributes,
  type InferCreationAttributes,
  type CreationOptional,
} from "sequelize";
import sequelize from "../conf/db.js";

export interface IRating {
  id?: number | undefined;
  trip_id: number;
  rater_id: number;
  rated_user_id: number;
  score: number;
  created_at?: Date | undefined;
  updated_at?: Date | undefined;
}

export class Rating extends Model<
  InferAttributes<Rating>,
  InferCreationAttributes<Rating>
> {
  declare id: CreationOptional<number>;
  declare trip_id: number;
  declare rater_id: number;
  declare rated_user_id: number;
  declare score: number;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

Rating.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    trip_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    rater_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    rated_user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    score: {
      type: DataTypes.TINYINT,
      allowNull: false,
      validate: {
        min: 1,
        max: 5,
      },
    },
    created_at: DataTypes.DATE,
    updated_at: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: "ratings",
    modelName: "Rating",
    timestamps: true,
    underscored: true,
  }
);

export default Rating;