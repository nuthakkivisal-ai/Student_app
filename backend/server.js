const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const app = express();

const allowedOrigins = [
    "http://localhost:5173",
    "https://student-app-three-theta.vercel.app",
    "https://student-okmxhmrsv-vish-9cd5.vercel.app"
];

app.use(cors({
    origin: (origin, callback) => {
        if (
            !origin ||
            allowedOrigins.includes(origin) ||
            origin.endsWith(".vercel.app")
        ) {
            return callback(null, true);
        }
        return callback(new Error("Not allowed by CORS"));
    },
    credentials: true
}));
app.use(express.json());

// Demo in-memory store (resets when Render restarts)
let users = [];
let students = [
    { id: 1, name: "Ravi", course: "Java Full Stack" },
    { id: 2, name: "Kiran", course: "ReactJS" },
    { id: 3, name: "Suresh", course: "Angular" }
];
let nextStudentId = students.reduce((max, s) => Math.max(max, s.id), 0) + 1;

async function initializeUser() {
    const hashedPassword = await bcrypt.hash(" ", 10);
    users.push({
        id: 1,
        username: "fish",
        password: hashedPassword
    });
}

// Health check
app.get("/api/health", (req, res) => {
    res.json({ status: "ok", students: students.length });
});

// POST /api/register - create a new account
app.post("/api/register", async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({
            message: "Username and password are required"
        });
    }

    const cleanUser = username.trim();
    if (cleanUser.length < 3 || password.length < 4) {
        return res.status(400).json({
            message: "Username min 3 chars, password min 4 chars"
        });
    }

    const exists = users.some(
        u => u.username.toLowerCase() === cleanUser.toLowerCase()
    );
    if (exists) {
        return res.status(409).json({
            message: "Username already exists"
        });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = {
        id: Date.now(),
        username: cleanUser,
        password: hashedPassword
    };
    users.push(newUser);

    const token = jwt.sign(
        { id: newUser.id, username: newUser.username },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || "1h" }
    );

    res.status(201).json({
        message: "Account created successfully",
        token,
        username: newUser.username
    });
});

// POST /api/login - public login endpoint
app.post("/api/login", async (req, res) => {
    const { username, password } = req.body;

    const user = users.find(u => u.username === username);
    if (!user) {
        return res.status(401).json({
            message: "Invalid username or password"
        });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
        return res.status(401).json({
            message: "Invalid username or password"
        });
    }

    const token = jwt.sign(
        { id: user.id, username: user.username },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || "1h" }
    );

    res.json({
        message: "Login successful",
        token,
        username: user.username
    });
});

// JWT authentication middleware
function verifyToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Access denied. Token missing."
        });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(403).json({
            message: "Invalid or expired token"
        });
    }
}

// GET /api/students - protected endpoint
app.get("/api/students", verifyToken, (req, res) => {
    res.json({
        message: "Students retrieved successfully",
        user: req.user.username,
        students
    });
});

// POST /api/students - protected endpoint
app.post("/api/students", verifyToken, (req, res) => {
    const { name, course } = req.body;

    if (!name || !course) {
        return res.status(400).json({
            message: "Name and course are required"
        });
    }

    const normalizedName = name.trim().toLowerCase();
    const normalizedCourse = course.trim().toLowerCase();

    const exists = students.some(
        s =>
            s.name.trim().toLowerCase() === normalizedName &&
            s.course.trim().toLowerCase() === normalizedCourse
    );

    if (exists) {
        return res.status(409).json({
            message: "Student already exists"
        });
    }

    const newStudent = {
        id: nextStudentId++,
        name: name.trim(),
        course: course.trim()
    };

    students.push(newStudent);

    res.status(201).json({
        message: "Student added successfully",
        student: newStudent
    });
});

// PUT /api/students/:id - protected endpoint
app.put("/api/students/:id", verifyToken, (req, res) => {
    const id = Number(req.params.id);
    const { name, course } = req.body;

    if (!name || !course) {
        return res.status(400).json({
            message: "Name and course are required"
        });
    }

    const index = students.findIndex(s => s.id === id);
    if (index === -1) {
        return res.status(404).json({
            message: "Student not found"
        });
    }

    const normalizedName = name.trim().toLowerCase();
    const normalizedCourse = course.trim().toLowerCase();

    const duplicate = students.some(
        (s, i) =>
            i !== index &&
            s.name.trim().toLowerCase() === normalizedName &&
            s.course.trim().toLowerCase() === normalizedCourse
    );

    if (duplicate) {
        return res.status(409).json({
            message: "Student already exists"
        });
    }

    students[index] = {
        ...students[index],
        name: name.trim(),
        course: course.trim()
    };

    res.json({
        message: "Student updated successfully",
        student: students[index]
    });
});

// DELETE /api/students/:id - protected endpoint
app.delete("/api/students/:id", verifyToken, (req, res) => {
    const id = Number(req.params.id);
    const initialLength = students.length;

    students = students.filter(s => s.id !== id);

    if (students.length === initialLength) {
        return res.status(404).json({
            message: "Student not found"
        });
    }

    res.json({
        message: "Student deleted successfully"
    });
});

const PORT = process.env.PORT || 5000;

initializeUser().then(() => {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
});