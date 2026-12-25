
import express, { Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import authRouter from "./routers/v1/auth.routes";

const app = express();

// Security
app.use(helmet());

// CORS
app.use(cors());

// Request parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/v1/auth", authRouter);

// Health check
app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "API is running",
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: "Route not found",
  });
});

export default app;
