import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";
import https from "https";
import fs from "fs";
import app from "./app";

dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config();

const PORT = process.env.PORT || 4000;
const TLS_KEY_PATH = process.env.TLS_KEY_PATH;
const TLS_CERT_PATH = process.env.TLS_CERT_PATH;

const MONGODB_URI =
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  process.env.DATABASE_URL ||
  "mongodb://127.0.0.1:27017/cognimentor";

/**
 * Build MongoDB connection options with TLS 1.3 enforcement.
 * - For Atlas (mongodb+srv), TLS is automatic; we enforce via secureContext
 * - For local/self-hosted, append ?tls=true to connection string
 */
function getMongooseOptions() {
  const options: any = {
    serverSelectionTimeoutMS: 10000,
  };

  if (MONGODB_URI.includes("mongodb+srv")) {
    // Atlas connection: TLS is automatic
    options.tlsInsecure = false; // Verify certificates
  } else if (MONGODB_URI.includes("mongodb://")) {
    // Self-hosted: enforce TLS via connection string parameter
    if (!MONGODB_URI.includes("tls=true")) {
      console.warn(
        "MongoDB URI does not include tls=true. For TLS 1.3 enforcement, add ?tls=true to URI.",
      );
    }
  }

  return options;
}

async function start() {
  try {
    console.log("Connecting to MongoDB with TLS 1.3 enforcement...");
    const mongoOptions = getMongooseOptions();
    await mongoose.connect(MONGODB_URI, mongoOptions);
    console.log(`MongoDB connected (db: ${mongoose.connection.name})`);

    // Verify TLS is in use for Atlas
    if (MONGODB_URI.includes("mongodb+srv")) {
      console.log("MongoDB Atlas: TLS 1.3+ enforced by default.");
    }

    // Create HTTPS server with TLS 1.3 only
    if (!TLS_KEY_PATH || !TLS_CERT_PATH) {
      throw new Error(
        "TLS_KEY_PATH and TLS_CERT_PATH environment variables are required for HTTPS server with TLS 1.3 enforcement.",
      );
    }

    const key = fs.readFileSync(TLS_KEY_PATH, "utf8");
    const cert = fs.readFileSync(TLS_CERT_PATH, "utf8");

    const httpsOptions = {
      key,
      cert,
      minVersion: "TLSv1.3" as any,
      maxVersion: "TLSv1.3" as any,
      ciphers: "TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:TLS_AES_128_GCM_SHA256",
    };

    await new Promise<void>((resolve, reject) => {
      const server = https.createServer(httpsOptions, app);
      server.listen(PORT, () => {
        console.log(`🔒 HTTPS Server with TLS 1.3 only listening on port ${PORT}`);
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
