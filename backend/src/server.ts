import express, {
  Router,
  type Express,
  type Request,
  type Response,
  type NextFunction,
} from "express";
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
    this.server.set("trust proxy", 1);
    this.server.use(helmet());

    const allowedOrigins = process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
      : ["http://localhost:4200", "https://uaaventon-web.onrender.com"];

    this.server.use(
      cors({
        origin: allowedOrigins,
        credentials: true,
      })
    );

    this.server.use(express.json({ limit: "100kb" }));
    this.server.use("/api", this.routes);

    this.server.use("/api", (_req: Request, res: Response) => {
      res.status(404).json({ message: "Ruta de API no encontrada" });
    });

    this.server.get("/", (_req, res) => {
      res.send("Servidor de UAAventón funcionando correctamente");
    });

    this.server.use(
      (err: unknown, _req: Request, res: Response, next: NextFunction) => {
        const httpErr = err as { status?: number; type?: string };

        if (httpErr?.type === "entity.too.large" || httpErr?.status === 413) {
          res
            .status(413)
            .json({ message: "El cuerpo de la petición excede el tamaño permitido" });
          return;
        }

        if (
          err instanceof SyntaxError &&
          httpErr?.status === 400 &&
          "body" in err
        ) {
          res
            .status(400)
            .json({ message: "JSON malformado en el cuerpo de la petición" });
          return;
        }

        next(err);
      }
    );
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