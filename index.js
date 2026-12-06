const express = require("express");
const cors = require("cors");
require("dotenv").config();
const cookieParser = require("cookie-parser");
const app = express();
const port = process.env.PORT || 5000;

const { connectToDatabase } = require("./config/db");

// middleware
app.use(
    cors({
        origin: ["http://localhost:3000"],
        credentials: true,
    }),
);
app.use(express.json());
app.use(cookieParser());

// Basic route
app.get("/", (req, res) => {
    res.send("Dune server is running...");
});

// Import routes
const doctorRoutes = require("./routes/doctor.routes");
const patientRoutes = require("./routes/patient.routes");

// Use routes
app.use("/api/doctors", doctorRoutes);
app.use("/api/patients", patientRoutes);

// Connect to database and start server
connectToDatabase()
    .then(() => {
        app.listen(port, () => {
            console.log(`Server running on port ${port}`);
        });
    })
    .catch((error) => {
        console.error("Failed to start server:", error);
        process.exit(1);
    });