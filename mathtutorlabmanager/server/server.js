import express from 'express';
import cors from 'cors';
import { pool } from './db.js';

const app = express();
const PORT = 3001;

app.use(cors());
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

// CREATE a student sign-in record
app.post('/api/sessions', async (req, res) => {
  const { date, student_email_id, arrival, departure, class_id, tutor_email_id } = req.body;
  if (!student_email_id || !class_id) {
    return res.status(400).json({ error: 'Student ID and class ID are required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO session_attendance
         (date, student_email_id, arrival, departure, class_id, tutor_email_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING session_id AS "session_ID",
                 TO_CHAR(date, 'YYYY-MM-DD') AS date,
                 student_email_id,
                 arrival,
                 departure,
                 class_id,
                 tutor_email_id`,
      [
        date || new Date().toISOString().slice(0, 10),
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

// UPDATE a session record (e.g. departure time)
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

// DELETE a session record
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
       VALUES ($1, $2, NULL, $3)
       ON CONFLICT (date, tutor_email_id)
       DO UPDATE SET arrival = EXCLUDED.arrival
       RETURNING TO_CHAR(date, 'YYYY-MM-DD') AS date,
                 arrival,
                 departure,
                 tutor_email_id`,
      [
        date || new Date().toISOString().slice(0, 10),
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
try {
  await pool.query('SELECT 1');
  app.listen(PORT, () => {
    console.log(`API running at http://localhost:${PORT}`);
  });
} catch (error) {
  console.error('Database connection failed:', error.message);
  process.exitCode = 1;
  await pool.end();
}
