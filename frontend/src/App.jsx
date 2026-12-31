import React, { useState, useRef, useMemo, useEffect } from "react";
import axios from "axios";
import "./App.css";

const BASE_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");
const API = `${BASE_URL}/api`;

const DEFAULT_AVATAR =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
            <rect width="80" height="80" rx="40" fill="#dbeafe"/>
            <circle cx="40" cy="30" r="14" fill="#1d4ed8"/>
            <path d="M16 70c4-15 16-22 24-22s20 7 24 22" fill="#1d4ed8"/>
        </svg>`
    );

function App() {
    const [authMode, setAuthMode] = useState("login"); // "login" | "register"
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [token, setToken] = useState(localStorage.getItem("token") || "");
    const [currentUser, setCurrentUser] = useState(
        localStorage.getItem("username") || ""
    );
    const [avatar, setAvatar] = useState(
        localStorage.getItem("profileAvatar") || DEFAULT_AVATAR
    );

    const [students, setStudents] = useState([]);
    const [name, setName] = useState("");
    const [course, setCourse] = useState("");
    const [loading, setLoading] = useState(false);

    // Search / Filter / Sort
    const [searchQuery, setSearchQuery] = useState("");
    const [courseFilter, setCourseFilter] = useState("ALL");
    const [sortBy, setSortBy] = useState("newest");

    // Modals
    const [editingStudent, setEditingStudent] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [popup, setPopup] = useState(null); // { text, type: "error" | "success" }
    const popupTimer = useRef(null);

    const showPopup = (text, type = "success") => {
        setPopup({ text, type });
        if (popupTimer.current) clearTimeout(popupTimer.current);
        popupTimer.current = setTimeout(() => setPopup(null), 3500);
    };

    const handleAvatarChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            showPopup("Please choose an image file", "error");
            return;
        }
        if (file.size > 1.5 * 1024 * 1024) {
            showPopup("Image must be under 1.5 MB", "error");
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            const result = String(reader.result || "");
            setAvatar(result);
            localStorage.setItem("profileAvatar", result);
            showPopup("Profile photo updated!", "success");
        };
        reader.readAsDataURL(file);
    };

    const forceLogout = (msg = "Session expired. Please log in again.") => {
        localStorage.removeItem("token");
        localStorage.removeItem("username");
        setToken("");
        setCurrentUser("");
        setStudents([]);
        setEditingStudent(null);
        setDeleteTarget(null);
        showPopup(msg, "error");
    };

    const handleAuthError = (error, fallback) => {
        const status = error.response?.status;
        if (status === 401 || status === 403) {
            forceLogout(error.response?.data?.message || "Session expired");
            return;
        }
        showPopup(error.response?.data?.message || fallback, "error");
    };

    const handleAuth = async (e) => {
        e.preventDefault();
        setLoading(true);
        const endpoint = authMode === "login" ? "login" : "register";

        try {
            const response = await axios.post(`${API}/${endpoint}`, {
                username,
                password
            });

            const { token: receivedToken, username: returnedUser } = response.data;
            localStorage.setItem("token", receivedToken);
            localStorage.setItem("username", returnedUser || username);
            setToken(receivedToken);
            setCurrentUser(returnedUser || username);
            setUsername("");
            setPassword("");
            showPopup(
                authMode === "login"
                    ? "Login successful!"
                    : "Account created & logged in!",
                "success"
            );
            await fetchStudents(receivedToken);
        } catch (error) {
            showPopup(
                error.response?.data?.message ||
                    (authMode === "login" ? "Login failed" : "Registration failed"),
                "error"
            );
        } finally {
            setLoading(false);
        }
    };

    const fetchStudents = async (jwtToken = token) => {
        if (!jwtToken) return;
        setLoading(true);
        try {
            const response = await axios.get(`${API}/students`, {
                headers: { Authorization: `Bearer ${jwtToken}` }
            });
            setStudents(response.data.students || []);
            if (response.data.user) {
                setCurrentUser(response.data.user);
            }
        } catch (error) {
            handleAuthError(error, "Unable to fetch students");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (token) {
            fetchStudents(token);
        }
    }, []);

    const addStudent = async (e) => {
        e.preventDefault();
        try {
            await axios.post(
                `${API}/students`,
                { name, course },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setName("");
            setCourse("");
            showPopup("Student added successfully!", "success");
            await fetchStudents();
        } catch (error) {
            handleAuthError(error, "Unable to add student");
        }
    };

    const updateStudent = async (e) => {
        e.preventDefault();
        if (!editingStudent) return;

        try {
            await axios.put(
                `${API}/students/${editingStudent.id}`,
                {
                    name: editingStudent.name,
                    course: editingStudent.course
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setEditingStudent(null);
            showPopup("Student updated successfully!", "success");
            await fetchStudents();
        } catch (error) {
            handleAuthError(error, "Unable to update student");
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            await axios.delete(`${API}/students/${deleteTarget.id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setDeleteTarget(null);
            await fetchStudents();
            showPopup("Student deleted successfully!", "success");
        } catch (error) {
            handleAuthError(error, "Delete failed");
        }
    };

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("username");
        setToken("");
        setCurrentUser("");
        setStudents([]);
        setEditingStudent(null);
        setDeleteTarget(null);
        showPopup("Logged out successfully", "success");
    };

    const uniqueCourses = useMemo(() => {
        const set = new Set(students.map(s => s.course.trim()).filter(Boolean));
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [students]);

    const filteredStudents = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        let list = students.filter(s => {
            const matchesCourse =
                courseFilter === "ALL" || s.course.trim() === courseFilter;
            const matchesSearch =
                !q ||
                s.name.toLowerCase().includes(q) ||
                s.course.toLowerCase().includes(q) ||
                String(s.id).includes(q);
            return matchesCourse && matchesSearch;
        });

        if (sortBy === "name") {
            list = [...list].sort((a, b) => a.name.localeCompare(b.name));
        } else if (sortBy === "course") {
            list = [...list].sort((a, b) => a.course.localeCompare(b.course));
        } else {
            list = [...list].sort((a, b) => a.id - b.id);
        }
        return list;
    }, [students, searchQuery, courseFilter, sortBy]);

    const exportCSV = () => {
        if (filteredStudents.length === 0) {
            showPopup("No students to export", "error");
            return;
        }
        const header = "ID,Name,Course\n";
        const rows = filteredStudents
            .map(s => {
                const safeName = `"${String(s.name).replace(/"/g, '""')}"`;
                const safeCourse = `"${String(s.course).replace(/"/g, '""')}"`;
                return `${s.id},${safeName},${safeCourse}`;
            })
            .join("\n");

        const blob = new Blob([header + rows], {
            type: "text/csv;charset=utf-8;"
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "students.csv";
        link.click();
        URL.revokeObjectURL(url);
        showPopup("Exported students.csv!", "success");
    };

    return (
        <div className="container">
            {/* Notification Modal */}
            {popup && (
                <div className="modal-backdrop" onClick={() => setPopup(null)}>
                    <div
                        className={`modal-card modal-${popup.type}`}
                        role="dialog"
                        aria-modal="true"
                        onClick={e => e.stopPropagation()}
                    >
                        <p className="modal-text">{popup.text}</p>
                        <button
                            type="button"
                            className="modal-btn"
                            onClick={() => setPopup(null)}
                        >
                            OK
                        </button>
                    </div>
                </div>
            )}

            {/* Edit Student Modal */}
            {editingStudent && (
                <div
                    className="modal-backdrop"
                    onClick={() => setEditingStudent(null)}
                >
                    <div
                        className="modal-card edit-modal"
                        role="dialog"
                        aria-modal="true"
                        onClick={e => e.stopPropagation()}
                    >
                        <h3>Edit Student</h3>
                        <form onSubmit={updateStudent}>
                            <input
                                placeholder="Student Name"
                                value={editingStudent.name}
                                onChange={e =>
                                    setEditingStudent({
                                        ...editingStudent,
                                        name: e.target.value
                                    })
                                }
                                required
                            />
                            <input
                                placeholder="Course"
                                value={editingStudent.course}
                                onChange={e =>
                                    setEditingStudent({
                                        ...editingStudent,
                                        course: e.target.value
                                    })
                                }
                                required
                            />
                            <div className="modal-actions">
                                <button type="submit">Save</button>
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => setEditingStudent(null)}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <div
                    className="modal-backdrop"
                    onClick={() => setDeleteTarget(null)}
                >
                    <div
                        className="modal-card modal-error"
                        role="dialog"
                        aria-modal="true"
                        onClick={e => e.stopPropagation()}
                    >
                        <h3>Delete Student?</h3>
                        <p className="modal-text">
                            Remove <strong>{deleteTarget.name}</strong> ({deleteTarget.course})?
                        </p>
                        <div className="modal-actions center">
                            <button
                                type="button"
                                className="btn-danger"
                                onClick={confirmDelete}
                            >
                                Delete
                            </button>
                            <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => setDeleteTarget(null)}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <header className="header">
                <h1>Secure Student Management</h1>
                {token && (
                    <div className="header-right">
                        <label
                            className="avatar-upload-label"
                            title="Change profile photo"
                        >
                            <img
                                src={avatar}
                                alt={currentUser || "User"}
                                className="avatar-sm"
                            />
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleAvatarChange}
                                hidden
                            />
                        </label>
                        <span className="user-badge">
                            {currentUser || "User"}
                        </span>
                        <button
                            type="button"
                            className="btn-secondary"
                            onClick={logout}
                        >
                            Logout
                        </button>
                    </div>
                )}
            </header>

            {!token ? (
                <div className="auth-box">
                    <div className="profile-preview">
                        <img
                            src={avatar}
                            alt="Profile"
                            className="avatar-lg"
                        />
                        <label className="upload-btn">
                            Change Photo
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleAvatarChange}
                                hidden
                            />
                        </label>
                    </div>

                    <div className="auth-tabs">
                        <button
                            type="button"
                            className={authMode === "login" ? "tab active" : "tab"}
                            onClick={() => setAuthMode("login")}
                        >
                            Login
                        </button>
                        <button
                            type="button"
                            className={authMode === "register" ? "tab active" : "tab"}
                            onClick={() => setAuthMode("register")}
                        >
                            Register
                        </button>
                    </div>

                    <form onSubmit={handleAuth} className="login">
                        <input
                            type="text"
                            placeholder="Username"
                            value={username}
                            onChange={e => setUsername(e.target.value)}
                            required
                        />
                        <input
                            type="password"
                            placeholder="Password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            required
                        />
                        <button type="submit" disabled={loading}>
                            {loading
                                ? "Please wait..."
                                : authMode === "login"
                                ? "Login"
                                : "Create Account"}
                        </button>
                    </form>
                </div>
            ) : (
                <div>
                    {/* Stats */}
                    <div className="stats-grid">
                        <div className="stat-card">
                            <span className="stat-label">Total Students</span>
                            <strong className="stat-value">{students.length}</strong>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Unique Courses</span>
                            <strong className="stat-value">
                                {uniqueCourses.length}
                            </strong>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Showing</span>
                            <strong className="stat-value">
                                {filteredStudents.length}
                            </strong>
                        </div>
                    </div>

                    {/* Add Form */}
                    <form onSubmit={addStudent} className="add-form">
                        <h3>Add New Student</h3>
                        <div className="inline-inputs">
                            <input
                                placeholder="Student Name"
                                value={name}
                                onChange={e => setName(e.target.value)}
                                required
                            />
                            <input
                                placeholder="Course"
                                value={course}
                                onChange={e => setCourse(e.target.value)}
                                required
                            />
                            <button type="submit">Add Student</button>
                        </div>
                    </form>

                    {/* Toolbar */}
                    <div className="toolbar">
                        <input
                            className="search-input"
                            placeholder="Search name, course, or ID..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                        />
                        <select
                            value={courseFilter}
                            onChange={e => setCourseFilter(e.target.value)}
                        >
                            <option value="ALL">All Courses</option>
                            {uniqueCourses.map(c => (
                                <option key={c} value={c}>
                                    {c}
                                </option>
                            ))}
                        </select>
                        <select
                            value={sortBy}
                            onChange={e => setSortBy(e.target.value)}
                        >
                            <option value="newest">Sort: Newest</option>
                            <option value="name">Sort: Name (A–Z)</option>
                            <option value="course">Sort: Course (A–Z)</option>
                        </select>
                        <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => fetchStudents()}
                        >
                            Refresh
                        </button>
                        <button
                            type="button"
                            className="btn-success"
                            onClick={exportCSV}
                        >
                            Export CSV
                        </button>
                    </div>

                    {/* Table */}
                    <h3>Student List</h3>
                    {filteredStudents.length === 0 ? (
                        <p className="empty-state">
                            No matching students found.
                        </p>
                    ) : (
                        <div className="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>Name</th>
                                        <th>Course</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredStudents.map(student => (
                                        <tr key={student.id}>
                                            <td>{student.id}</td>
                                            <td>{student.name}</td>
                                            <td>{student.course}</td>
                                            <td className="action-cell">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setEditingStudent({ ...student })
                                                    }
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn-danger"
                                                    onClick={() => setDeleteTarget(student)}
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default App;