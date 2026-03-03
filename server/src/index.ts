import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";
import app from "./app";

dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config();

const PORT = process.env.PORT || 4000;
const MONGODB_URI =
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  process.env.DATABASE_URL ||
  "mongodb://127.0.0.1:27017/cognimentor";

async function start() {
  try {
    console.log("Connecting to MongoDB...");
    await mongoose.connect(MONGODB_URI);
    console.log(`MongoDB connected (db: ${mongoose.connection.name})`);

    await new Promise<void>((resolve, reject) => {
      const server = app.listen(PORT, () => {
        console.log(`Server listening on port ${PORT}`);
        resolve();
      });

      server.on("error", (err) => reject(err));
    });
  } catch (err) {
    const e = err as NodeJS.ErrnoException;
    if (e?.code === "EADDRINUSE") {
      console.warn(
        `Port ${PORT} is already in use. Server is likely already running.`,
      );
      process.exit(0);
    }

    console.error("Failed to start server", err);
    process.exit(1);
  }
}

start();
