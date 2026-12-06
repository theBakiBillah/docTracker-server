const { client, getDB } = require("../config/db");
const { ObjectId } = require("mongodb");

// Helper: docTracker DB থেকে doctors collection
const doctorsCol = () => client.db("docTracker").collection("doctors");
const patientsCol = () => client.db("docTracker").collection("patients");

// Helper: valid ObjectId?
const toObjId = (id) => (ObjectId.isValid(id) ? new ObjectId(id) : null);

/* ------------------- GET ALL DOCTORS (search/filter/paginate) ------------------- */
async function getAllDoctors(req, res) {
    try {
        const {
            search = "",
            specialization,
            hospital,
            startDate,
            endDate,
            page = 1,
            limit = 8,
        } = req.query;

        const filter = {};

        if (search.trim()) {
            const rx = new RegExp(search.trim(), "i");
            filter.$or = [{ name: rx }, { specialization: rx }, { hospital: rx }];
        }

        if (specialization) filter.specialization = specialization;
        if (hospital) filter.hospital = hospital;

        if (startDate || endDate) {
            filter.createdAt = {};
            if (startDate) filter.createdAt.$gte = new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                filter.createdAt.$lte = end;
            }
        }

        const pageNum = Math.max(parseInt(page, 10) || 1, 1);
        const limitNum = Math.min(Math.max(parseInt(limit, 10) || 8, 1), 100);
        const skip = (pageNum - 1) * limitNum;

        const [doctors, total] = await Promise.all([
            doctorsCol()
                .find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limitNum)
                .toArray(),
            doctorsCol().countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            message: "Doctors fetched successfully",
            data: doctors,
            meta: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.ceil(total / limitNum),
            },
        });
    } catch (error) {
        console.error("Error fetching doctors:", error);
        res.status(500).json({ success: false, message: "Failed to fetch doctors" });
    }
}

/* ------------------- GET DOCTOR BY ID (with patients) ------------------- */
async function getDoctorById(req, res) {
    try {
        const _id = toObjId(req.params.id);
        if (!_id) {
            return res.status(400).json({ success: false, message: "Invalid doctor ID" });
        }

        const doctor = await doctorsCol().findOne({ _id });
        if (!doctor) {
            return res.status(404).json({ success: false, message: "Doctor not found" });
        }

        const patients = await patientsCol()
            .find({ doctorId: _id })
            .sort({ createdAt: -1 })
            .toArray();

        res.status(200).json({
            success: true,
            data: { ...doctor, patients },
        });
    } catch (error) {
        console.error("Error fetching doctor:", error);
        res.status(500).json({ success: false, message: "Failed to fetch doctor" });
    }
}

/* ------------------- CREATE DOCTOR ------------------- */
async function createDoctor(req, res) {
    try {
        const { name, specialization, hospital, phone, email, image } = req.body;

        if (!name || !specialization || !hospital || !phone || !email) {
            return res.status(400).json({ success: false, message: "All fields are required" });
        }

        const exists = await doctorsCol().findOne({ email });
        if (exists) {
            return res
                .status(400)
                .json({ success: false, message: "Doctor with this email already exists" });
        }

        const doc = {
            name,
            specialization,
            hospital,
            phone,
            email,
            image: image || "",
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        const result = await doctorsCol().insertOne(doc);
        res.status(201).json({
            success: true,
            message: "Doctor created successfully",
            data: { _id: result.insertedId, ...doc },
        });
    } catch (error) {
        console.error("Error creating doctor:", error);
        res.status(500).json({ success: false, message: "Failed to create doctor" });
    }
}

/* ------------------- UPDATE DOCTOR ------------------- */
async function updateDoctor(req, res) {
    try {
        const _id = toObjId(req.params.id);
        if (!_id) {
            return res.status(400).json({ success: false, message: "Invalid doctor ID" });
        }

        const updates = { ...req.body, updatedAt: new Date() };
        delete updates._id;

        const result = await doctorsCol().findOneAndUpdate(
            { _id },
            { $set: updates },
            { returnDocument: "after" },
        );

        if (!result.value) {
            return res.status(404).json({ success: false, message: "Doctor not found" });
        }

        res.status(200).json({
            success: true,
            message: "Doctor updated successfully",
            data: result.value,
        });
    } catch (error) {
        console.error("Error updating doctor:", error);
        res.status(500).json({ success: false, message: "Failed to update doctor" });
    }
}

/* ------------------- DELETE DOCTOR (cascade patients) ------------------- */
async function deleteDoctor(req, res) {
    try {
        const _id = toObjId(req.params.id);
        if (!_id) {
            return res.status(400).json({ success: false, message: "Invalid doctor ID" });
        }

        const result = await doctorsCol().deleteOne({ _id });
        if (result.deletedCount === 0) {
            return res.status(404).json({ success: false, message: "Doctor not found" });
        }

        await patientsCol().deleteMany({ doctorId: _id });

        res.status(200).json({
            success: true,
            message: "Doctor and associated patients deleted",
        });
    } catch (error) {
        console.error("Error deleting doctor:", error);
        res.status(500).json({ success: false, message: "Failed to delete doctor" });
    }
}

/* ------------------- GET PATIENTS OF A DOCTOR ------------------- */
async function getDoctorPatients(req, res) {
    try {
        const _id = toObjId(req.params.id);
        if (!_id) {
            return res.status(400).json({ success: false, message: "Invalid doctor ID" });
        }

        const patients = await patientsCol()
            .find({ doctorId: _id })
            .sort({ createdAt: -1 })
            .toArray();

        res.status(200).json({
            success: true,
            message: "Patients fetched successfully",
            data: patients,
            meta: { total: patients.length },
        });
    } catch (error) {
        console.error("Error fetching doctor patients:", error);
        res.status(500).json({ success: false, message: "Failed to fetch patients" });
    }
}

module.exports = {
    getAllDoctors,
    getDoctorById,
    createDoctor,
    updateDoctor,
    deleteDoctor,
    getDoctorPatients,
};