import { Router } from "express";
import { RatingController } from "../controllers/rating.controller.js";
import { verifyToken } from "../middlewares/auth.middleware.js";

const ratingController = new RatingController();

export class RatingRoutes {
  static get router(): Router {
    const router = Router();

    router.get("/my-given", verifyToken, ratingController.getMyGivenRatings);

    return router;
  }
}