const mongoose = require("./server/node_modules/mongoose");
const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/cognimentor";
const user = {
  id: "23456",
  password: "password",
  firstName: "יהודית",
  lastName: "לוי",
  gender: "Female",
  email: "yudit@example.com",
  mobile: "0501234567",
  role: "Researcher",
  type: "researcher",
  status: "Active"
};

(async () => {
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  await db.collection("users").updateOne({ id: user.id }, { $set: user }, { upsert: true });
  await db.collection("systemUsers").updateOne({ id: user.id }, { $set: user }, { upsert: true });
  console.log("restored_user_23456");
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
