const express = require("express");
const router = express.Router();

const {
    getAllDoctors,
    getDoctorById,
    createDoctor,
    updateDoctor,
    deleteDoctor,
    getDoctorPatients,
} = require("../controllers/doctor.controller");

// List + Create
router.get("/all", getAllDoctors);
router.post("/", createDoctor);

// Single doctor
router.get("/:id", getDoctorById);
router.put("/:id", updateDoctor);
router.delete("/:id", deleteDoctor);

// Doctor's patients
router.get("/:id/patients", getDoctorPatients);

module.exports = router;