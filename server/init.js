// server/init.js - Database initialization script
const sqlite3 = require("sqlite3").verbose();
const fs = require("fs");
const path = require("path");

// Ensure data directory exists
const dataDir = path.join(__dirname, "..", "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
  console.log("📁 Created data directory");
}

const dbPath = path.join(dataDir, "silviesclub.db");

// Remove existing database if it exists
if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
  console.log("🗑️ Removed existing database");
}

// Create new database
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("❌ Error creating database:", err.message);
    process.exit(1);
  }
  console.log("📊 Created new database at:", dbPath);
});

// Create tables with correct schema matching your server expectations
const tables = [
  {
    name: 'grades',
    sql: `
      CREATE TABLE grades (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL
      )
    `
  },
  {
    name: 'teachers',
    sql: `
      CREATE TABLE teachers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        firstName TEXT NOT NULL,
        lastName TEXT NOT NULL
      )
    `
  },
  {
    name: 'classes',
    sql: `
      CREATE TABLE classes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        classNR TEXT UNIQUE NOT NULL,
        teacherID INTEGER,
        FOREIGN KEY (teacherID) REFERENCES teachers (id)
      )
    `
  },
  {
    name: 'learners',
    sql: `
      CREATE TABLE learners (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        firstName TEXT NOT NULL,
        lastName TEXT NOT NULL,
        gradeID INTEGER,
        classNR TEXT,
        teacherID INTEGER,
        FOREIGN KEY (gradeID) REFERENCES grades (id),
        FOREIGN KEY (teacherID) REFERENCES teachers (id)
      )
    `
  },
  {
    name: 'meritTypes',
    sql: `
      CREATE TABLE meritTypes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT UNIQUE NOT NULL,
        points INTEGER NOT NULL DEFAULT 0
      )
    `
  },
  {
    name: 'merits',
    sql: `
      CREATE TABLE merits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        learnerID INTEGER NOT NULL,
        term TEXT,
        type TEXT NOT NULL,
        givenByID INTEGER,
        points INTEGER NOT NULL DEFAULT 0,
        dateGiven DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (learnerID) REFERENCES learners (id),
        FOREIGN KEY (givenByID) REFERENCES teachers (id)
      )
    `
  }
];

// Create tables sequentially
async function createTables() {
  for (const table of tables) {
    try {
      await new Promise((resolve, reject) => {
        db.run(table.sql, (err) => {
          if (err) reject(err);
          else {
            console.log(`✅ Created table: ${table.name}`);
            resolve();
          }
        });
      });
    } catch (err) {
      console.error(`❌ Error creating table ${table.name}:`, err.message);
      process.exit(1);
    }
  }
}

// Insert some default merit types if none exist
const defaultMeritTypes = [
  { type: 'Academic Excellence', points: 10 },
  { type: 'Good Behavior', points: 5 },
  { type: 'Leadership', points: 15 },
  { type: 'Community Service', points: 10 },
  { type: 'Sports Achievement', points: 8 },
  { type: 'Arts & Culture', points: 8 },
  { type: 'Attendance', points: 3 },
  { type: 'Homework Completion', points: 2 }
];

async function insertDefaultData() {
  console.log("📝 Inserting default merit types...");
  
  for (const merit of defaultMeritTypes) {
    try {
      await new Promise((resolve, reject) => {
        db.run(
          "INSERT INTO meritTypes (type, points) VALUES (?, ?)",
          [merit.type, merit.points],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    } catch (err) {
      console.error(`Error inserting merit type ${merit.type}:`, err.message);
    }
  }
  
  console.log(`✅ Inserted ${defaultMeritTypes.length} default merit types`);
}

// Insert some sample data for testing
async function insertSampleData() {
  console.log("📝 Inserting sample data for testing...");
  
  try {
    // Insert sample grades
    const grades = ['Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
    for (const grade of grades) {
      await new Promise((resolve, reject) => {
        db.run("INSERT INTO grades (name) VALUES (?)", [grade], (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    }
    
    // Insert sample teachers
    const teachers = [
      { firstName: 'John', lastName: 'Smith' },
      { firstName: 'Sarah', lastName: 'Johnson' },
      { firstName: 'Mike', lastName: 'Brown' },
      { firstName: 'Lisa', lastName: 'Davis' }
    ];
    
    for (const teacher of teachers) {
      await new Promise((resolve, reject) => {
        db.run(
          "INSERT INTO teachers (firstName, lastName) VALUES (?, ?)",
          [teacher.firstName, teacher.lastName],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }
    
    // Insert sample learners
    const learners = [
      { firstName: 'Alice', lastName: 'Wilson', gradeID: 1, classNR: '8A', teacherID: 1 },
      { firstName: 'Bob', lastName: 'Johnson', gradeID: 1, classNR: '8A', teacherID: 1 },
      { firstName: 'Charlie', lastName: 'Brown', gradeID: 2, classNR: '9B', teacherID: 2 },
      { firstName: 'Diana', lastName: 'Smith', gradeID: 2, classNR: '9B', teacherID: 2 },
      { firstName: 'Eve', lastName: 'Davis', gradeID: 3, classNR: '10C', teacherID: 3 }
    ];
    
    for (const learner of learners) {
      await new Promise((resolve, reject) => {
        db.run(
          "INSERT INTO learners (firstName, lastName, gradeID, classNR, teacherID) VALUES (?, ?, ?, ?, ?)",
          [learner.firstName, learner.lastName, learner.gradeID, learner.classNR, learner.teacherID],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }
    
    // Insert sample merits
    const merits = [
      { learnerID: 1, term: 'Term 1', type: 'Academic Excellence', points: 10, givenByID: 1 },
      { learnerID: 1, term: 'Term 1', type: 'Good Behavior', points: 5, givenByID: 1 },
      { learnerID: 2, term: 'Term 1', type: 'Sports Achievement', points: 8, givenByID: 2 },
      { learnerID: 3, term: 'Term 1', type: 'Leadership', points: 15, givenByID: 3 },
      { learnerID: 4, term: 'Term 1', type: 'Community Service', points: 10, givenByID: 2 },
      { learnerID: 5, term: 'Term 1', type: 'Arts & Culture', points: 8, givenByID: 3 }
    ];
    
    for (const merit of merits) {
      await new Promise((resolve, reject) => {
        db.run(
          "INSERT INTO merits (learnerID, term, type, points, givenByID) VALUES (?, ?, ?, ?, ?)",
          [merit.learnerID, merit.term, merit.type, merit.points, merit.givenByID],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }
    
    console.log(`✅ Inserted sample data successfully`);
    
  } catch (error) {
    console.error("Error inserting sample data:", error.message);
  }
}

// Main initialization function
async function initialize() {
  try {
    console.log("🚀 Initializing database...\n");
    
    await createTables();
    await insertDefaultData();
    await insertSampleData();
    
    console.log("\n🎉 Database initialization complete!");
    console.log("📋 Database contains:");
    console.log("   • 5 sample grades");
    console.log("   • 4 sample teachers");
    console.log("   • 5 sample learners");
    console.log("   • 8 merit types");
    console.log("   • 6 sample merits");
    console.log("\n📖 Your database is ready at:", dbPath);
    console.log("\n🚀 Next steps:");
    console.log("   1. Run: npm start (to start the server)");
    console.log("   2. Visit: http://localhost:6000");
    console.log("   3. Check the dashboard statistics");
    
  } catch (error) {
    console.error("💥 Initialization failed:", error);
  } finally {
    db.close();
  }
}

initialize();