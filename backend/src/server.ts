import express, { Router, type Express } from "express";
import cors from "cors";
import helmet from "helmet";

type serverOptions = {
  port: number;
  routes: Router;
};

export class Server {
  private readonly port: number;
  private readonly server: Express;
  private readonly routes: Router;

  constructor(options: serverOptions) {
    this.server = express();
    this.port = options.port;
    this.routes = options.routes;
    this.configureMiddlewares();
  }

  private configureMiddlewares() {
    this.server.use(helmet());

    const allowedOrigins = process.env.CORS_ORIGIN 
      ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
      : ["http://localhost:4200", "https://uaaventon-web.onrender.com"];

    this.server.use(cors({
      origin: allowedOrigins,
      credentials: true
    }));

    this.server.use(express.json());
    this.server.use("/api", this.routes);

    this.server.get("/", (_req, res) => {
      res.send("Servidor de UAAventon funcionando correctamente");
    });
  }

  public get app(): Express {
    return this.server;
  }

  public start() {
    this.server.listen(this.port, () => {
      console.log(`server running on port: ${this.port}`);
    });
  }
}