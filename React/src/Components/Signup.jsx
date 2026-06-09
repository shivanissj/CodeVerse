 import React, { useState } from "react";
import axios from "axios";
import "./Login.css";


const Signup = ({ switchToLogin }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("user");
  const [error, setError] = useState("");

  const handleSignup = async () => {
    try {
      const response = await axios.post("http://localhost:5000/api/signup", {
        username,
        password,
        role,
      });

      if (response.data.success) {
        alert("New user created!");
        switchToLogin(); // go back to login after signup
      } else {
        setError(response.data.message);
      }
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Try again.");
    }
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <div className="logo">CodeVerse</div>
        <h2>Create Account</h2>

        <div className="role-buttons">
          <button className={role === "user" ? "selected" : ""} onClick={() => setRole("user")}>User</button>
          <button className={role === "creator" ? "selected" : ""} onClick={() => setRole("creator")}>Creator</button>
        </div>

        <input type="text" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />

        <button className="login-btn" onClick={handleSignup}>Sign Up</button>

        {error && <p className="error-msg">{error}</p>}

        <p className="signup-link">
          Already have an account?{" "}
          <span style={{ cursor: "pointer", color: "#1e3c90", fontWeight: "bold" }} onClick={switchToLogin}>
            Log in
          </span>
        </p>
      </div>
    </div>
  );
};

export default Signup;
