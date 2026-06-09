import mongoose from "mongoose";

export const connectMongo = async () => {
  try {
   await mongoose.connect("mongodb://127.0.0.1:27017/quizapp");

    console.log("MongoDB connected");
  } catch (err) {
    console.error("MongoDB connection error:", err);
  }
};
