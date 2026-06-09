 
import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";

import Login from "./Components/Login";
import TestCreator from "./Components/TestCreator";
// If you have a student page
import User from "./Components/User";
import UserTestPage from "./Components/UserTestPage";
 

function App() {
  return (
    <Router>
      <Routes>
  <Route path="/" element={<Login />} />
  <Route path="/user" element={<User />} />
  <Route path="/creator" element={<TestCreator />} />

  {/* Add this for the test page */}
  <Route path="/test/:testId" element={<UserTestPage />} />
</Routes>

    </Router>
  );
}

export default App;
