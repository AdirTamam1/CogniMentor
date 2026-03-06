import { Router } from "express";
import mongoose from "mongoose";

const router = Router();

// GET /avatars
// Returns all avatars from the database
router.get("/", async (req, res) => {
  try {
    const db = mongoose.connection.db;
    if (!db) {
      return res.status(500).json({ error: "database not connected" });
    }

    const avatars = await db.collection("avatars").find({}).toArray();

    return res.json({ avatars });
  } catch (err) {
    console.error("avatars fetch error", err);
    return res.status(500).json({ error: "server error" });
  }
});

export default router;
