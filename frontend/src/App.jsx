import React, { useState, useRef } from "react";
import axios from "axios";
import "./App.css";

const BASE_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");
const API = `${BASE_URL}/api`;

function App() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [token, setToken] = useState(
        localStorage.getItem("token") || ""
    );
    const [students, setStudents] = useState([]);
    const [name, setName] = useState("");
    const [course, setCourse] = useState("");
    const [editingStudent, setEditingStudent] = useState(null); // { id, name, course }
    const [popup, setPopup] = useState(null); // { text, type: "error" | "success" }
    const popupTimer = useRef(null);

    const showPopup = (text, type = "success") => {
        setPopup({ text, type });
        if (popupTimer.current) clearTimeout(popupTimer.current);
        popupTimer.current = setTimeout(() => setPopup(null), 3500);
    };

    const handleLogin = async (e) => {
        e.preventDefault();

        try {
            const response = await axios.post(
                `${API}/login`,
                { username, password }
            );

            const receivedToken = response.data.token;

            localStorage.setItem("token", receivedToken);
            setToken(receivedToken);
            showPopup("Login successful!", "success");

            await fetchStudents(receivedToken);
        } catch (error) {
            showPopup(
                error.response?.data?.message || "Login failed",
                "error"
            );
        }
    };

    const fetchStudents = async (jwtToken = token) => {
        try {
            const response = await axios.get(
                `${API}/students`,
                {
                    headers: {
                        Authorization: `Bearer ${jwtToken}`
                    }
                }
            );

            setStudents(response.data.students);
        } catch (error) {
            showPopup(
                error.response?.data?.message ||
                "Unable to fetch students",
                "error"
            );
        }
    };

    const addStudent = async (e) => {
        e.preventDefault();

        try {
            await axios.post(
                `${API}/students`,
                { name, course },
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setName("");
            setCourse("");
            showPopup("Student added successfully!", "success");
            await fetchStudents();
        } catch (error) {
            showPopup(
                error.response?.data?.message ||
                "Unable to add student",
                "error"
            );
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
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setEditingStudent(null);
            showPopup("Student updated successfully!", "success");
            await fetchStudents();
        } catch (error) {
            showPopup(
                error.response?.data?.message ||
                "Unable to update student",
                "error"
            );
        }
    };

    const deleteStudent = async (id) => {
        try {
            await axios.delete(
                `${API}/students/${id}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            await fetchStudents();
            showPopup("Student deleted successfully!", "success");
        } catch (error) {
            showPopup(
                error.response?.data?.message || "Delete failed",
                "error"
            );
        }
    };

    const logout = () => {
        localStorage.removeItem("token");
        setToken("");
        setStudents([]);
        setEditingStudent(null);
        showPopup("Logged out successfully", "success");
    };

    return (
        <div className="container">
            {popup && (
                <div
                    className="modal-backdrop"
                    onClick={() => setPopup(null)}
                >
                    <div
                        className={`modal-card modal-${popup.type}`}
                        role="dialog"
                        aria-modal="true"
                        onClick={(e) => e.stopPropagation()}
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

            {editingStudent && (
                <div
                    className="modal-backdrop"
                    onClick={() => setEditingStudent(null)}
                >
                    <div
                        className="modal-card edit-modal"
                        role="dialog"
                        aria-modal="true"
                        onClick={(e) => e.stopPropagation()}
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

            <h1>Secure Student Management</h1>

            {!token ? (
                <form onSubmit={handleLogin} className="login">
                    <h2>User Login</h2>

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

                    <button type="submit">Login</button>
                </form>
            ) : (
                <div>
                    <h2>Student Dashboard</h2>
                    <p>JWT Authentication Successful!</p>

                    <button onClick={logout}>Logout</button>
                    <button onClick={() => fetchStudents()}>
                        Get Students
                    </button>

                    <form onSubmit={addStudent} className="add-form">
                        <h3>Add New Student</h3>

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
                    </form>

                    <h3>Student List</h3>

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
                            {students.map(student => (
                                <tr key={student.id}>
                                    <td>{student.id}</td>
                                    <td>{student.name}</td>
                                    <td>{student.course}</td>
                                    <td>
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
                                            onClick={() =>
                                                deleteStudent(student.id)
                                            }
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
    );
}

export default App;