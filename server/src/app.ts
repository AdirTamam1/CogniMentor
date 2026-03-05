import cors from "cors";
import express from "express";
import authRoutes from "./routes/auth";
import exercisesRoutes from "./routes/exercises";
import participantsRoutes from "./routes/participants";
import systemUsersRoutes from "./routes/systemUsers";
import uploadStageRoutes from "./routes/upload-stage";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/auth", authRoutes);
app.use("/exercises/upload-from-image", uploadStageRoutes);
app.use("/exercises", exercisesRoutes);
app.use("/participants", participantsRoutes);
app.use("/systemUsers", systemUsersRoutes);

app.get("/", (req, res) =>
  res.json({ ok: true, message: "Cognimentor server" }),
);

export default app;
