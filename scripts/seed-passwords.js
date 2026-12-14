// seed-passwords.js - sets the demo password for all accounts.
// Run: npm run seed   (again later = all passwords go back to the demo password)

require('dotenv').config({ quiet: true });
const bcrypt = require('bcrypt');
const { pool, many, transaction } = require('../src/db');

const DEMO_PASSWORD = 'password123';
const ROUNDS = 10; // how slow bcrypt is; slower means harder to guess

async function seed() {
  const students = await many('SELECT student_id FROM student ORDER BY student_id');
  const lecturers = await many('SELECT lecturer_id FROM lecturer ORDER BY lecturer_id');

  await transaction(async (client) => {
    // Each account gets its own hash. bcrypt adds a random salt every time, so
    // the hashes are different although the password is the same.
    for (const { student_id: id } of students) {
      await client.query('UPDATE student SET password_hash = $1 WHERE student_id = $2',
        [await bcrypt.hash(DEMO_PASSWORD, ROUNDS), id]);
    }
    for (const { lecturer_id: id } of lecturers) {
      await client.query('UPDATE lecturer SET password_hash = $1 WHERE lecturer_id = $2',
        [await bcrypt.hash(DEMO_PASSWORD, ROUNDS), id]);
    }
    await client.query(
      `INSERT INTO admin_user (username, full_name, password_hash)
       VALUES ('admin', 'System Administrator', $1)
       ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
      [await bcrypt.hash(DEMO_PASSWORD, ROUNDS)]);
  });

  console.log(`Password "${DEMO_PASSWORD}" set for ${students.length} students, ${lecturers.length} lecturers and 1 admin.`);
}

seed()
  .catch((error) => {
    console.error('Seeding failed:', error.message || error.code);
    console.error('Check the values in .env and run sql/02_auth.sql first.');
    process.exitCode = 1;
  })
  .finally(() => pool.end());
