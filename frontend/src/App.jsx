import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import LandingPage from './pages/LandingPage';
import Dashboard from './pages/Dashboard';
import ResumeBuilder from './pages/ResumeBuilder';
import AtsAnalyzer from './pages/AtsAnalyzer';
import CoverLetter from './pages/CoverLetter';
import Login from './pages/Login';
import './index.css';

function App() {
  return (
    <Router>
      <div className="app-container">
        <Navbar />
        <main className="main-content">
          <Routes>
            <Route path="/"      element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={
              <ProtectedRoute><Dashboard /></ProtectedRoute>
            } />
            <Route path="/builder" element={
              <ProtectedRoute><ResumeBuilder /></ProtectedRoute>
            } />
            <Route path="/builder/:id" element={
              <ProtectedRoute><ResumeBuilder /></ProtectedRoute>
            } />
            <Route path="/ats" element={
              <ProtectedRoute><AtsAnalyzer /></ProtectedRoute>
            } />
            <Route path="/cover-letter" element={
              <ProtectedRoute><CoverLetter /></ProtectedRoute>
            } />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
