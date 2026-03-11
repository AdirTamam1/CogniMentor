import cors from "cors";
import express from "express";
import authRoutes from "./routes/auth";
import avatarsRoutes from "./routes/avatars";
import exercisesRoutes from "./routes/exercises";
import mediationsRoutes from "./routes/mediations";
import participantsRoutes from "./routes/participants";
import statisticsRoutes from "./routes/statistics";
import systemUsersRoutes from "./routes/systemUsers";
import uploadStageRoutes from "./routes/upload-stage";

import path from "path";

const app = express();

app.use(cors());
app.use(express.json({ limit: "20mb" }));

app.use("/plots", express.static(path.join(__dirname, "../statistical-analysis/output/plots")));

app.use("/auth", authRoutes);
app.use("/exercises/upload-from-image", uploadStageRoutes);
app.use("/avatars", avatarsRoutes);
app.use("/exercises", exercisesRoutes);
app.use("/mediations", mediationsRoutes);
app.use("/participants", participantsRoutes);
app.use("/statistics", statisticsRoutes);
app.use("/systemUsers", systemUsersRoutes);

app.get("/", (req, res) =>
  res.json({ ok: true, message: "Cognimentor server" }),
);

export default app;
