// testData.js - Add sample data to test your application
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'silviesclub.db');
const db = new sqlite3.Database(dbPath);

console.log('Adding test data...');

// Add test data in sequence
async function addTestData() {
  // Add grades
  await new Promise((resolve) => {
    db.run("INSERT OR IGNORE INTO grades (id, name) VALUES (1, 'Grade 8')", resolve);
  });
  await new Promise((resolve) => {
    db.run("INSERT OR IGNORE INTO grades (id, name) VALUES (2, 'Grade 9')", resolve);
  });

  // Add teachers
  await new Promise((resolve) => {
    db.run("INSERT INTO teachers (id, firstName, lastName) VALUES (1, 'John', 'Smith')", resolve);
  });
  await new Promise((resolve) => {
    db.run("INSERT INTO teachers (id, firstName, lastName) VALUES (2, 'Jane', 'Doe')", resolve);
  });

  // Add learners
  await new Promise((resolve) => {
    db.run("INSERT INTO learners (id, firstName, lastName, gradeID, classNR, teacherID) VALUES (1, 'Alice', 'Johnson', 1, '8A', 1)", resolve);
  });
  await new Promise((resolve) => {
    db.run("INSERT INTO learners (id, firstName, lastName, gradeID, classNR, teacherID) VALUES (2, 'Bob', 'Wilson', 1, '8A', 1)", resolve);
  });
  await new Promise((resolve) => {
    db.run("INSERT INTO learners (id, firstName, lastName, gradeID, classNR, teacherID) VALUES (3, 'Carol', 'Brown', 2, '9B', 2)", resolve);
  });

  // Add some merits
  await new Promise((resolve) => {
    db.run("INSERT INTO merits (learnerID, term, type, points) VALUES (1, 'Term 1', 'Academic Excellence', 10)", resolve);
  });
  await new Promise((resolve) => {
    db.run("INSERT INTO merits (learnerID, term, type, points) VALUES (1, 'Term 1', 'Good Behavior', 5)", resolve);
  });
  await new Promise((resolve) => {
    db.run("INSERT INTO merits (learnerID, term, type, points) VALUES (2, 'Term 1', 'Leadership', 15)", resolve);
  });
  await new Promise((resolve) => {
    db.run("INSERT INTO merits (learnerID, term, type, points) VALUES (3, 'Term 1', 'Sports Achievement', 8)", resolve);
  });

  console.log('Test data added successfully!');
  
  // Verify the data
  db.get('SELECT COUNT(*) as count FROM learners', [], (err, row) => {
    console.log('Learners:', row ? row.count : 'Error');
  });
  db.get('SELECT COUNT(*) as count FROM merits', [], (err, row) => {
    console.log('Merits:', row ? row.count : 'Error');
    db.close();
  });
}

addTestData().catch(console.error);