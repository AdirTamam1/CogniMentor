import dotenv from "dotenv";
import path from "path";

import mongoose from "mongoose";
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config();
const { SERVER_MOCK_DATA } = require("../../../serverMockData");

const MONGODB_URI =
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  process.env.DATABASE_URL ||
  "mongodb://127.0.0.1:27017/cognimentor";

async function run() {
  const conn = mongoose.connection;
  conn.on("error", (err) => {
    console.error("Mongo connection error:", err);
  });

  try {
    console.log("Connecting to MongoDB...");
    await mongoose.connect(MONGODB_URI);
    console.log("Connected. Seeding data...");

    const db = conn.db;

    const {
      systemUsers = [],
      participants = [],
      exercises = [],
      sessions = [],
      avatars = [],
    } = SERVER_MOCK_DATA as any;

    await db.collection("users").deleteMany({});
    if (systemUsers.length)
      await db.collection("users").insertMany(systemUsers);
    console.log(`Inserted users: ${systemUsers.length}`);

    await db.collection("participants").deleteMany({});
    if (participants.length)
      await db.collection("participants").insertMany(participants);
    console.log(`Inserted participants: ${participants.length}`);

    await db.collection("exercises").deleteMany({});
    if (exercises.length)
      await db.collection("exercises").insertMany(exercises);
    console.log(`Inserted exercises: ${exercises.length}`);

    await db.collection("sessions").deleteMany({});
    if (sessions.length) await db.collection("sessions").insertMany(sessions);
    console.log(`Inserted sessions: ${sessions.length}`);

    await db.collection("avatars").deleteMany({});
    if (avatars.length) await db.collection("avatars").insertMany(avatars);
    console.log(`Inserted avatars: ${avatars.length}`);

    console.log("Seeding complete.");
    await mongoose.disconnect();
  } catch (err) {
    console.error("Seed failed:", err);
    process.exit(1);
  }
}

run();
