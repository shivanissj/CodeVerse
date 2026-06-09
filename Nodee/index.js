import express from "express";
import cors from "cors";       // import cors middleware
import authRoutes from "./routes/auth.js";
import testRoutes from "./routes/tests.js";
import usersRouter from "./routes/users.js";

import dotenv from "dotenv";
dotenv.config();



const app = express();
app.use(express.json());
console.log("✅ OpenAI Key Loaded:", !!process.env.OPENAI_API_KEY);

// Enable CORS for your frontend
app.use(cors({
  origin: "http://localhost:5173", // React frontend URL
  credentials: true                // if you want to send cookies
}));


// Routes
app.use("/api", authRoutes);
app.use("/api/tests", testRoutes);
app.use("/api/users", usersRouter);



const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
