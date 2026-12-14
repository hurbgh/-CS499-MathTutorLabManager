import { useEffect, useState } from 'react';
import { Routes, Route, NavLink } from 'react-router';
import Home from './components/Home';
import StudentSignIn from './components/StudentSignIn';
import TutorSignIn from './components/TutorSignIn';
import AdminDashboard from './components/AdminDashboard';
import { sessionAttendance } from './data/mockData';
import './App.css';

export default function App() {
  const [records, setRecords] = useState([]);
  const [tutorSessions, setTutorSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadData() {
      try {
        const [sessionsRes, tutorsRes] = await Promise.all([
          fetch('/api/sessions'),
          fetch('/api/tutors/attendance'),
        ]);

        if (!sessionsRes.ok) throw new Error('Could not load session records');
        if (!tutorsRes.ok) throw new Error('Could not load tutor attendance');

        const sessionsData = await sessionsRes.json();
        const tutorsData = await tutorsRes.json();

        setRecords(sessionsData);
        setTutorSessions(tutorsData);
        setError('');
      } catch (err) {
        // Fallback so UI still shows records if backend is not running
        setRecords(sessionAttendance);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

    async function handleSignIn(newRecord) {
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRecord),
      });
      const data = await res.json().catch(() => ({})); // server's error: "..." message if any
      if (!res.ok) {
        // Shows the server real message, example: "This student is already signed in today"
        setError(data.error || 'Could not save student sign-in');
        return;
      }
      setRecords((prev) => [data, ...prev]);
      setError('');
    } catch (err) {
      setError('Could not reach the server.');
    }
  }

  async function handleClockIn(tutorRecord) {
    try {
      const res = await fetch('/api/tutors/clock-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tutor_email_id: tutorRecord.tutor_email_id,
          date: tutorRecord.date,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not save tutor clock-in');
        return;
      }
      setTutorSessions((prev) => [{ ...data, arrival: tutorRecord.arrival }, ...prev]);
      setError('');
    } catch (err) {
      setError('Could not reach the server.');
    }
  }

  async function handleDeleteRecord(sessionId) {
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Could not delete record');
      setRecords((prev) => prev.filter((r) => r.session_ID !== sessionId));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="app">
      <nav className="navbar">
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/student">Student Sign-In</NavLink>
        <NavLink to="/tutor">Tutor Sign-In</NavLink>
        <NavLink to="/admin">Admin Dashboard</NavLink>
      </nav>

      {error && <p role="alert" className="error">{error}</p>}

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/student" element={<StudentSignIn onSignIn={handleSignIn} />} />
        <Route path="/tutor" element={<TutorSignIn onClockIn={handleClockIn} />} />
        <Route
          path="/admin"
          element={
            <AdminDashboard
              records={records}
              tutorSessions={tutorSessions}
              loading={loading}
              onDelete={handleDeleteRecord}
            />
          }
        />
      </Routes>
    </div>
  );
}