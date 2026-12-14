import express from 'express';
import cors from 'cors';
import { pool } from './db.js';

export const app = express();
const PORT = 3001;
//code placed here to keep safe from test
// CORS limited to my own frontend origin (AI helped with the security practice)
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());
// AI Disclosure: I got help from google gemini to help me write all these
//I wou;d write the get and translate my sql documentation to it, but issues woudl come up
//I got help from google gemini to help me understand the syntax and how to write it properly and what went wrong
//SQL from my previous database project, translated with me and AI to this, following the CRUD it needs to do

// READ all session attendance records
app.get('/api/sessions', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT session_id AS "session_ID",
              TO_CHAR(date, 'YYYY-MM-DD') AS date,
              student_email_id,
              arrival,
              departure,
              class_id,
              tutor_email_id
       FROM session_attendance
       ORDER BY session_id DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load sessions' });
  }
});

// Students currently signed in today open sessions only, not signed out
app.get('/api/sessions/current', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT session_id, student_email_id, class_id, arrival
       FROM session_attendance
       WHERE date = CURRENT_DATE AND departure IS NULL
       ORDER BY arrival`
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load signed-in students' });
  }
});

// CREATE a student sign-in record
app.post('/api/sessions', async (req, res) => {
  const { date, student_email_id, arrival, departure, class_id, tutor_email_id } = req.body;
  if (!student_email_id || !class_id) {
    return res.status(400).json({ error: 'Student ID and class ID are required' });
  }

  //prevent duplicate sign-in: reject if this student already has an open session today
  try {
    const dup = await pool.query(
      `SELECT 1 FROM session_attendance
       WHERE student_email_id = $1 AND date = CURRENT_DATE AND departure IS NULL`,
      [student_email_id]
    );
    if (dup.rowCount > 0) {
      return res.status(409).json({ error: 'This student is already signed in today' });
    }
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Could not save sign-in' });
  }

  try {
        const result = await pool.query(
      `INSERT INTO session_attendance
         (date, student_email_id, arrival, departure, class_id, tutor_email_id)
       VALUES (CURRENT_DATE, $1, $2, $3, $4, $5)
       RETURNING session_id AS "session_ID",
                 TO_CHAR(date, 'YYYY-MM-DD') AS date,
                 student_email_id,
                 arrival,
                 departure,
                 class_id,
                 tutor_email_id`,
      [
        student_email_id,
        arrival || new Date().toTimeString().slice(0, 8),
        departure || null,
        class_id,
        tutor_email_id || null,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not save sign-in' });
  }
});

// Student sign out: close today open session for this student, find the open session, UPDATE it for the sign out time
//Date is not needed from front end react, query database for the date instead. AI told me its more relaible to do query date
app.patch('/api/sessions/signout', async (req, res) => {
  const { student_email_id } = req.body;
  if (!student_email_id) {
    return res.status(400).json({ error: 'Student ID is required' });
  }

  try {
    const result = await pool.query(
      `UPDATE session_attendance
       SET departure = CURRENT_TIME
       WHERE student_email_id = $1
         AND departure IS NULL
         AND date = CURRENT_DATE
       RETURNING session_id AS "session_ID",
                 TO_CHAR(date, 'YYYY-MM-DD') AS date,
                 student_email_id,
                 arrival,
                 TO_CHAR(departure, 'HH24:MI:SS') AS departure,
                 class_id,
                 tutor_email_id`,
      [student_email_id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'No open session found for this student today' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not sign out student' });
  }
});

// UPDATE a session record (departure time for this)
app.patch('/api/sessions/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE session_attendance
       SET departure = COALESCE($1, departure),
           class_id = COALESCE($2, class_id)
       WHERE session_id::text = $3
       RETURNING session_id AS "session_ID",
                 TO_CHAR(date, 'YYYY-MM-DD') AS date,
                 student_email_id,
                 arrival,
                 departure,
                 class_id,
                 tutor_email_id`,
      [req.body?.departure ?? null, req.body?.class_id ?? null, req.params.id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not update session' });
  }
});

// DELETE a session record (ADMIN ONLY)
app.delete('/api/sessions/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM session_attendance WHERE session_id::text = $1',
      [req.params.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not delete session' });
  }
});

// Tutor clock-in
app.post('/api/tutors/clock-in', async (req, res) => {
  const { tutor_email_id, date, arrival } = req.body;
  if (!tutor_email_id) {
    return res.status(400).json({ error: 'Tutor ID is required' });
  }

  try {
        const result = await pool.query(
      `INSERT INTO tutor_attendance (date, arrival, departure, tutor_email_id)
       VALUES (CURRENT_DATE, $1, NULL, $2)
       RETURNING TO_CHAR(date, 'YYYY-MM-DD') AS date,
                 arrival,
                 departure,
                 tutor_email_id`,
      [
        arrival || new Date().toTimeString().slice(0, 8),
        tutor_email_id,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not clock in tutor' });
  }
});

// Tutor clock-out: close today open shift for this tutor
app.patch('/api/tutors/clock-out', async (req, res) => {
  const { tutor_email_id } = req.body;
  if (!tutor_email_id) {
    return res.status(400).json({ error: 'Tutor ID is required' });
  }

  try {
    const result = await pool.query(
      `UPDATE tutor_attendance
       SET departure = CURRENT_TIME
       WHERE tutor_email_id = $1
         AND departure IS NULL
         AND date = CURRENT_DATE
       RETURNING TO_CHAR(date, 'YYYY-MM-DD') AS date,
                 arrival,
                 departure,
                 tutor_email_id`,
      [tutor_email_id]
    );
    {/**Catching errors for tutors */}
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'No open shift found for this tutor today' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not clock out tutor' });
  }
});

//It seems the tutor attendance can go blank on refresh. So thos code gets the tutor attendance today.
app.get('/api/tutors/attendance', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT TO_CHAR(date, 'YYYY-MM-DD') AS date,
              arrival,
              departure,
              tutor_email_id
       FROM tutor_attendance
       ORDER BY date DESC, arrival DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load tutor attendance' });
  }
});

// Tutors currently clocked in today (open shifts only)
app.get('/api/tutors/current', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT tutor_email_id, arrival
       FROM tutor_attendance
       WHERE date = CURRENT_DATE AND departure IS NULL
       ORDER BY arrival`
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load clocked-in tutors' });
  }
});
