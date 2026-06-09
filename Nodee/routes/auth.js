import express from "express";
import bcrypt from "bcrypt";
import db from "../db.js";

const router = express.Router();

// SIGNUP API
router.post("/signup", async (req, res) => {
  try {
    const { role, email, password } = req.body;

    if (!role || !email || !password) {
      return res.status(400).json({ message: "All fields required" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
// SIGNUP API
if (role === "user") {
  const [rows] = await db.query("SELECT * FROM Users WHERE email = ?", [email]);
  if (rows.length > 0) {
    return res.status(400).json({ message: "User already exists, please login" });
  }
  const result = await db.query("INSERT INTO Users (email, password) VALUES (?, ?)", [email, hashedPassword]);
  const insertedId = result[0].insertId; // Get the auto-increment ID
  return res.json({
    message: "User signup successful",
    user: {
      id: insertedId,
      email,
      role
    }
  });
} else if (role === "creator") {
  const [rows] = await db.query("SELECT * FROM Creators WHERE email = ?", [email]);
  if (rows.length > 0) {
    return res.status(400).json({ message: "Creator already exists, please login" });
  }
  const result = await db.query("INSERT INTO Creators (email, password) VALUES (?, ?)", [email, hashedPassword]);
  const insertedId = result[0].insertId; // Get the auto-increment ID
  return res.json({
     success: true, 
    message: "Creator signup successful",
    user: {
      id: insertedId,
      email,
      role
    }
  });
}

    res.status(400).json({ message: "Invalid role" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// LOGIN API
router.post("/login", async (req, res) => {
  try {
    const { role, email, password } = req.body;

    if (!role || !email || !password) {
      return res.status(400).json({ message: "All fields required" });
    }

    let table = role === "user" ? "Users" : role === "creator" ? "Creators" : null;
    if (!table) return res.status(400).json({ message: "Invalid role" });

    // Get user/creator from DB
    const [rows] = await db.query(`SELECT * FROM ${table} WHERE email = ?`, [email]);
    if (rows.length === 0) {
      return res.status(404).json({ message: "No account found. Please signup first." });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ message: "Invalid password" });
    }

    // Return id, role, email
    res.json({
       success: true, 
      message: "Login successful",
      user: {
        id: user.user_id||user.creator_id,
        email: user.email,
        role
      }
    });

  } catch (err) {
    console.error("Error in API:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});


export default router; 
