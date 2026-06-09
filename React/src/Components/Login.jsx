 import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "./Login.css";

export default function Login() {
  const [role, setRole] = useState("user"); // frontend default role selection
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  // Login function
  const handleLogin = async () => {
    setError("");
    if (!email || !password) {
      setError("Please fill all fields.");
      return;
    }
    try {
      const res = await axios.post("http://localhost:3000/api/login", {
        email,
        password,
        role
      });

      // Backend returns { message, user: { id, email, role } }
      if (res.data.user) {
        const user = res.data.user;

        // Save user info in localStorage
        localStorage.setItem("user", JSON.stringify(user));

        alert("Login successful!");

        // Redirect based on role and pass userId
        if (user.role === "user") navigate("/user", { state: { userId: user.id } });
        else if (user.role === "creator") navigate("/creator", { state: { userId: user.id } });
      } else {
        setError(res.data.message || "Login failed.");
      }
    } catch (err) {
      console.error(err.response?.data || err.message);
      setError(err.response?.data?.message || "Error connecting to server.");
    }
  };

  // Signup function
  const handleSignup = async () => {
    setError("");
    if (!email || !password) {
      setError("Please fill all fields.");
      return;
    }
    try {
      const res = await axios.post("http://localhost:3000/api/signup", {
        email,
        password,
        role // frontend selected role sent to backend
      });

      // Backend returns { message, user: { id, email, role } }
      if (res.data.user) {
        const user = res.data.user;

        // Save user info in localStorage
        localStorage.setItem("user", JSON.stringify(user));

        alert("Signup successful!");

        // Redirect based on role and pass userId
        if (user.role === "user") navigate("/user", { state: { userId: user.id } });
        else if (user.role === "creator") navigate("/creator", { state: { userId: user.id } });
      } else {
        setError(res.data.message || "Signup failed.");
      }
    } catch (err) {
      console.error(err.response?.data || err.message);
      setError(err.response?.data?.message || "Error connecting to server.");
    }
  };

  return (
    <div className="login-card">
      <div className="avatar-icon">
        <svg xmlns="http://www.w3.org/2000/svg" width="25" height="25" fill="currentColor" className="bi bi-person" viewBox="0 0 16 16">
          <path d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6m2-3a2 2 0 1 1-4 0 2 2 0 0 1 4 0m4 8c0 1-1 1-1 1H3s-1 0-1-1 1-4 6-4 6 3 6 4m-1-.004c-.001-.246-.154-.986-.832-1.664C11.516 10.68 10.289 10 8 10s-3.516.68-4.168 1.332c-.678.678-.83 1.418-.832 1.664z" />
        </svg>
      </div>

      <h1>Welcome to CodeVerse</h1>
      <p>An Online Test Platform</p>

      <form className="login-form" onSubmit={(e) => e.preventDefault()}>
        <label className="form-label">Select Role</label>
        <div className="role-selector">
          <button
            type="button"
            className={role === "user" ? "role-btn active" : "role-btn"}
            onClick={() => setRole("user")}
          >
            <div className="log">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-person-fill" viewBox="0 0 16 16">
                <path d="M3 14s-1 0-1-1 1-4 6-4 6 3 6 4-1 1-1 1zm5-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6" />
              </svg>
              <p>User</p>
            </div>
          </button>

          <button
            type="button"
            className={role === "creator" ? "role-btn active" : "role-btn"}
            onClick={() => setRole("creator")}
          >
            <div className="log">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-person-check-fill" viewBox="0 0 16 16">
                <path fillRule="evenodd" d="M15.854 5.146a.5.5 0 0 1 0 .708l-3 3a.5.5 0 0 1-.708 0l-1.5-1.5a.5.5 0 0 1 .708-.708L12.5 7.793l2.646-2.647a.5.5 0 0 1 .708 0" />
                <path d="M1 14s-1 0-1-1 1-4 6-4 6 3 6 4-1 1-1 1zm5-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6" />
              </svg>
              <p>Creator</p>
            </div>
          </button>
        </div>

        <label className="form-label">Email</label>
        <div className="input-wrapper">
          <span className="input-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-envelope" viewBox="0 0 16 16">
              <path d="M0 4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v.217l7 4.2 7-4.2V4a1 1 0 0 0-1-1zm13 2.383-4.708 2.825L15 11.105zm-.034 6.876-5.64-3.471L8 9.583l-1.326-.795-5.64 3.47A1 1 0 0 0 2 13h12a1 1 0 0 0 .966-.741M1 11.105l4.708-2.897L1 5.383z" />
            </svg>
          </span>
          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <label className="form-label">Password</label>
        <div className="input-wrapper">
          <span className="input-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-lock" viewBox="0 0 16 16">
              <path fillRule="evenodd" d="M8 0a4 4 0 0 1 4 4v2.05a2.5 2.5 0 0 1 2 2.45v5a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 2 13.5v-5a2.5 2.5 0 0 1 2-2.45V4a4 4 0 0 1 4-4M4.5 7A1.5 1.5 0 0 0 3 8.5v5A1.5 1.5 0 0 0 4.5 15h7a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 11.5 7zM8 1a3 3 0 0 0-3 3v2h6V4a3 3 0 0 0-3-3" />
            </svg>
          </span>
          <input
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {error && <p className="error-msg">{error}</p>}

        <div className="login-buttons">
          <button type="button" className="login-btn" onClick={handleLogin}>
            Login
          </button>
          <button type="button" className="signup-btn" onClick={handleSignup}>
            Sign Up
          </button>
        </div>
      </form>
    </div>
  );
}
