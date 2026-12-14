import { app } from './app.js';
import { pool } from './db.js';

const PORT = 3001;
//running tests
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