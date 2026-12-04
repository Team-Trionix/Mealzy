require("node:dns").setServers(["8.8.8.8", "1.1.1.1"]);
const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const env = require("./config/env");
const connectDB = require("./config/db");
const { notFound, errorHandler } = require("./middleware/errors");

const app = express();

app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
app.use(cors(env.clientOrigins.length ? { origin: env.clientOrigins } : {}));
app.use(express.json({ limit: "8mb" })); 

app.get("/api/health", (req, res) => res.json({ ok: true, time: new Date().toISOString() }));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/users", require("./routes/users"));
app.use("/api/foods", require("./routes/foods"));
app.use("/api/requests", require("./routes/requests"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/contact", require("./routes/contact"));
app.use("/api", notFound);

app.use(express.static(env.frontendDir));

app.use(errorHandler);

if (require.main === module) {
  connectDB()
    .then(() => {
      app.listen(env.port, () => {
        console.log(`[server] Mealzy running on http://localhost:${env.port}`);
        require("./services/expiry").startExpiryJob(env.expiryJobSec);
      });
    })
    .catch((err) => {
      console.error("\n[db] Could not connect to MongoDB:", err.message);
      console.error("[db] Check MONGODB_URI in backend/.env and that MongoDB is running.\n");
      process.exit(1);
    });
}

module.exports = app;
