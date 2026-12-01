import { Sequelize } from "sequelize";
import dotenv from "dotenv";

dotenv.config();

const dbHost = process.env.DB_HOST || "localhost";
const isRemoteDb = dbHost !== "localhost" && dbHost !== "127.0.0.1";

const sequelize = new Sequelize(
  process.env.DB_NAME as string,
  process.env.DB_USER as string,
  process.env.DB_PASSWORD as string,
  {
    host: dbHost,
    port: Number(process.env.DB_PORT) || 3306,
    dialect: "mysql",
    logging: false,
    ...(isRemoteDb && {
      dialectOptions: {
        ssl: {
          require: true,
          rejectUnauthorized: false,
        },
      },
    }),
    define: {
      timestamps: true,
      underscored: true,
    },
  }
);

export default sequelize;