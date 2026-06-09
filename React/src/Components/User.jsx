 import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import "./User.css";

export default function User() {
  const navigate = useNavigate();
  const location = useLocation();
  const [userId, setUserId] = useState("");
  const [testUrl, setTestUrl] = useState("");

  useEffect(() => {
    const storedUser = location.state?.user || localStorage.getItem("user");
    if (!storedUser) {
      alert("You must login first!");
      navigate("/", { replace: true });
      return;
    }

    const parsedUser =
      typeof storedUser === "string" ? JSON.parse(storedUser) : storedUser;

    if (parsedUser.role !== "user") {
      alert("Access denied! Only users can access this page.");
      navigate("/", { replace: true });
      return;
    }

    setUserId(parsedUser.id);
  }, [location.state, navigate]);

  if (!userId) return null;

  // 🔹 Handle Join Test
const handleJoinTest = async () => {
  if (!testUrl.trim()) {
    alert("Please enter a test URL.");
    return;
  }

  try {
    const res = await axios.post("http://localhost:3000/api/users/join-test", {
      link: testUrl,
      userId,
    });

    // ✅ Check if backend actually returned a test
    if (res.data.testId) {
      navigate(`/test/${res.data.testId}`, {
        state: { userId: res.data.userId }, // ✅ correct userId
      });
    } else {
      alert("Link does not exist");
    }
  } catch (err) {
    if (err.response && err.response.status === 404) {
      alert("Link does not exist");
    } else {
      console.error(err);
      alert("Error joining test. Try again.");
    }
  }
};

  return (
    <div className="page">
      <div className="dashboard-card">
        <h2>Student Dashboard</h2>
        <p>Access and take tests assigned by your instructor</p>
        <p>Logged in User ID: {userId}</p>

        <div className="button-group">
          <button className="secondary-btn">View Results</button>
        </div>

        <div className="form-group">
          <label htmlFor="test-url" className="label">
            Test URL
          </label>
          <input
            type="text"
            id="test-url"
            value={testUrl}
            onChange={(e) => setTestUrl(e.target.value)}
            placeholder="Enter the test URL..."
            className="input"
          />
        </div>

        <button className="primary-btn" onClick={handleJoinTest}>
          Join Test
        </button>
      </div>
    </div>
  );
}
