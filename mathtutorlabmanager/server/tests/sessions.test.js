import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { pool } from '../db.js';
//basic test
async function seed() {
  await pool.query(`INSERT INTO student VALUES ('jd123','John Doe',false) ON CONFLICT DO NOTHING`);
  await pool.query(`INSERT INTO classes VALUES ('MATH-221','Calculus I') ON CONFLICT DO NOTHING`);
}
//AI disclosure, I got help from AI making sure my tests did properly check, and considered cases I missed
beforeEach(async () => {
  //Safety guard: never empty tables in any database except the test one
  const { rows } = await pool.query('SELECT current_database() AS name');
  if (rows[0].name !== 'tutorlab_test') {
    throw new Error(`Refusing to run tests on database "${rows[0].name}"`);
  }
  await pool.query('TRUNCATE session_attendance, tutor_attendance');
});

afterAll(async () => {
  await pool.end(); //test run exit
});

describe('GET /api/sessions', () => {
  it('returns 200 and an empty array when there are no sessions', async () => {
    const res = await request(app).get('/api/sessions');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveLength(0);
  });
});

describe('POST /api/sessions', () => {
  it('returns 400 and saves nothing when student ID is missing', async () => {
    const res = await request(app).post('/api/sessions').send({ class_id: 'MATH-221' });
    expect(res.statusCode).toBe(400);
    const { rows } = await pool.query('SELECT * FROM session_attendance');
    expect(rows).toHaveLength(0);
  });

  it('returns 201 and stores the session', async () => {
    await seed();
    const res = await request(app).post('/api/sessions')
      .send({ student_email_id: 'jd123', class_id: 'MATH-221' });
    expect(res.statusCode).toBe(201);
    expect(res.body.student_email_id).toBe('jd123');
    const { rows } = await pool.query('SELECT * FROM session_attendance');
    expect(rows).toHaveLength(1);
  });

  it('returns 409 when the student is already signed in today', async () => {
    await seed();
    await request(app).post('/api/sessions').send({ student_email_id: 'jd123', class_id: 'MATH-221' });
    const res = await request(app).post('/api/sessions')
      .send({ student_email_id: 'jd123', class_id: 'MATH-221' });
    expect(res.statusCode).toBe(409);
  });
});

describe('PATCH /api/sessions/signout', () => {
  it('signs a student out and stamps the departure time', async () => {
    await seed();
    await request(app).post('/api/sessions').send({ student_email_id: 'jd123', class_id: 'MATH-221' });

    const res = await request(app).patch('/api/sessions/signout')
      .send({ student_email_id: 'jd123' });

    expect(res.statusCode).toBe(200);
    expect(res.body.departure).toBeTruthy();

    const { rows } = await pool.query(
      'SELECT * FROM session_attendance WHERE departure IS NULL'
    );
    expect(rows).toHaveLength(0);
  });

  it('returns 404 when the student has no open session today', async () => {
    const res = await request(app).patch('/api/sessions/signout')
      .send({ student_email_id: 'jd123' });
    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/tutors/clock-in', () => {
  it('returns 400 when tutor ID is missing', async () => {
    const res = await request(app).post('/api/tutors/clock-in').send({});
    expect(res.statusCode).toBe(400);
  });
});

describe('DELETE /api/sessions/:id', () => {
  it('returns 404 for an unknown ID', async () => {
    const res = await request(app).delete('/api/sessions/999999');
    expect(res.statusCode).toBe(404);
  });
});