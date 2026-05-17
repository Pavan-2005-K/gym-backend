const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const helmet = require("helmet");
const morgan = require("morgan");

// Load environment variables
dotenv.config();

// Route Imports
const authRoutes = require("./routes/authRoutes");
const membershipRoutes = require("./routes/membershipRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const trainerRoutes = require("./routes/trainerRoutes");

// Initialize App
const app = express();

/*
========================================
MIDDLEWARE
========================================
*/
app.use(cors());
app.use(express.json());
app.use(helmet());
app.use(morgan("dev"));

/*
========================================
ENVIRONMENT CHECK
========================================
*/
if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET missing in .env");
  process.exit(1);
}

if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI missing in .env");
  process.exit(1);
}

/*
========================================
MONGODB CONNECTION
========================================
*/
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB Connected Successfully");
  })
  .catch((error) => {
    console.error("MongoDB Connection Error:", error);
    process.exit(1);
  });

/*
========================================
DEFAULT ROUTE
========================================
*/
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Gym Membership Management Backend Running",
  });
});

/*
========================================
API HEALTH CHECK
========================================
*/
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    status: "Server is healthy",
    uptime: process.uptime(),
  });
});

/*
========================================
ROUTES
========================================
*/
app.use("/api/auth", authRoutes);

app.use("/api/membership", membershipRoutes);

app.use("/api/attendance", attendanceRoutes);

app.use("/api/trainer", trainerRoutes);

/*
========================================
404 ROUTE
========================================
*/
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route Not Found",
  });
});

/*
========================================
GLOBAL ERROR HANDLER
========================================
*/
app.use((err, req, res, next) => {
  console.error(err.stack);

  res.status(500).json({
    success: false,
    message: "Internal Server Error",
    error: err.message,
  });
});

/*
========================================
SERVER
========================================
*/
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});