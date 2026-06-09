// routes/users.js
import express from "express";
import db from "../db.js";

const router = express.Router();

/**
 * @route POST /api/users/join-test
 * @desc  User tries to join a test using a link
 */
router.post("/join-test", async (req, res) => {
  const { link, userId } = req.body;

  if (!link || !userId) {
    return res.status(400).json({ error: "Missing link or userId" });
  }

  try {
    const conn = await db.getConnection();

    // Check if test link exists
    const [rows] = await conn.query(
      "SELECT TestID FROM TestLink WHERE Link = ?",
      [link]
    );

    conn.release();

    if (rows.length === 0) {
      return res.status(404).json({ error: "Test link does not exist" });
    }

    const testId = rows[0].TestID;

    // (Optional) You could log user joining test here in another table

    return res.json({
      message: "Test found",
      testId,
      userId,
    });
  } catch (err) {
    console.error("Error in /join-test:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});






export default router;
