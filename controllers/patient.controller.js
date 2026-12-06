const { client } = require("../config/db");
const { ObjectId } = require("mongodb");

const doctorsCol = () => client.db("docTracker").collection("doctors");
const patientsCol = () => client.db("docTracker").collection("patients");

const toObjId = (id) => (ObjectId.isValid(id) ? new ObjectId(id) : null);

/* ------------------- CREATE PATIENT ------------------- */
async function createPatient(req, res) {
    try {
        const { name, age, condition, phone, doctorId } = req.body;

        if (!name || !age || !condition || !phone || !doctorId) {
            return res
                .status(400)
                .json({ success: false, message: "All fields including doctorId are required" });
        }

        const doc_id = toObjId(doctorId);
        if (!doc_id) {
            return res.status(400).json({ success: false, message: "Invalid doctorId" });
        }

        const doctor = await doctorsCol().findOne({ _id: doc_id });
        if (!doctor) {
            return res.status(400).json({ success: false, message: "Doctor not found" });
        }

        const doc = {
            name,
            age: parseInt(age, 10),
            condition,
            phone,
            doctorId: doc_id,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        const result = await patientsCol().insertOne(doc);
        res.status(201).json({
            success: true,
            message: "Patient created successfully",
            data: { _id: result.insertedId, ...doc },
        });
    } catch (error) {
        console.error("Error creating patient:", error);
        res.status(500).json({ success: false, message: "Failed to create patient" });
    }
}

/* ------------------- GET ALL PATIENTS (search/filter/paginate) ------------------- */
async function getAllPatients(req, res) {
    try {
        const {
            search = "",
            condition,
            doctorId,
            startDate,
            endDate,
            page = 1,
            limit = 10,
        } = req.query;

        const filter = {};

        if (search.trim()) {
            const rx = new RegExp(search.trim(), "i");
            filter.$or = [{ name: rx }, { condition: rx }];
        }

        if (condition) filter.condition = condition;

        if (doctorId) {
            const doc_id = toObjId(doctorId);
            if (!doc_id) {
                return res.status(400).json({ success: false, message: "Invalid doctorId" });
            }
            filter.doctorId = doc_id;
        }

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
        const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
        const skip = (pageNum - 1) * limitNum;

        const [patients, total] = await Promise.all([
            patientsCol()
                .aggregate([
                    { $match: filter },
                    { $sort: { createdAt: -1 } },
                    { $skip: skip },
                    { $limit: limitNum },
                    {
                        $lookup: {
                            from: "doctors",
                            localField: "doctorId",
                            foreignField: "_id",
                            as: "doctor",
                        },
                    },
                    { $unwind: { path: "$doctor", preserveNullAndEmptyArrays: true } },
                ])
                .toArray(),
            patientsCol().countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            message: "Patients fetched successfully",
            data: patients,
            meta: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.ceil(total / limitNum),
            },
        });
    } catch (error) {
        console.error("Error fetching patients:", error);
        res.status(500).json({ success: false, message: "Failed to fetch patients" });
    }
}

/* ------------------- GET PATIENT BY ID ------------------- */
async function getPatientById(req, res) {
    try {
        const _id = toObjId(req.params.id);
        if (!_id) {
            return res.status(400).json({ success: false, message: "Invalid patient ID" });
        }

        const result = await patientsCol()
            .aggregate([
                { $match: { _id } },
                {
                    $lookup: {
                        from: "doctors",
                        localField: "doctorId",
                        foreignField: "_id",
                        as: "doctor",
                    },
                },
                { $unwind: { path: "$doctor", preserveNullAndEmptyArrays: true } },
            ])
            .toArray();

        if (!result.length) {
            return res.status(404).json({ success: false, message: "Patient not found" });
        }

        res.status(200).json({ success: true, data: result[0] });
    } catch (error) {
        console.error("Error fetching patient:", error);
        res.status(500).json({ success: false, message: "Failed to fetch patient" });
    }
}

/* ------------------- UPDATE PATIENT ------------------- */
async function updatePatient(req, res) {
    try {
        const _id = toObjId(req.params.id);
        if (!_id) {
            return res.status(400).json({ success: false, message: "Invalid patient ID" });
        }

        const updates = { ...req.body, updatedAt: new Date() };
        delete updates._id;

        if (updates.doctorId) {
            const doc_id = toObjId(updates.doctorId);
            if (!doc_id) {
                return res.status(400).json({ success: false, message: "Invalid doctorId" });
            }
            updates.doctorId = doc_id;
        }
        if (updates.age) updates.age = parseInt(updates.age, 10);

        const result = await patientsCol().findOneAndUpdate(
            { _id },
            { $set: updates },
            { returnDocument: "after" },
        );

        if (!result.value) {
            return res.status(404).json({ success: false, message: "Patient not found" });
        }

        res.status(200).json({
            success: true,
            message: "Patient updated",
            data: result.value,
        });
    } catch (error) {
        console.error("Error updating patient:", error);
        res.status(500).json({ success: false, message: "Failed to update patient" });
    }
}

/* ------------------- DELETE PATIENT ------------------- */
async function deletePatient(req, res) {
    try {
        const _id = toObjId(req.params.id);
        if (!_id) {
            return res.status(400).json({ success: false, message: "Invalid patient ID" });
        }

        const result = await patientsCol().deleteOne({ _id });
        if (result.deletedCount === 0) {
            return res.status(404).json({ success: false, message: "Patient not found" });
        }

        res.status(200).json({ success: true, message: "Patient deleted successfully" });
    } catch (error) {
        console.error("Error deleting patient:", error);
        res.status(500).json({ success: false, message: "Failed to delete patient" });
    }
}

module.exports = {
    createPatient,
    getAllPatients,
    getPatientById,
    updatePatient,
    deletePatient,
};