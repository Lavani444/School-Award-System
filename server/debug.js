// debug.js - Comprehensive database debugging script
const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const dbPath = path.join(__dirname, "..", "data", "silviesclub.db");

console.log("🔍 Starting comprehensive database debug...");
console.log("📍 Database path:", dbPath);

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("❌ Error connecting to database:", err.message);
    process.exit(1);
  }
  console.log("✅ Connected to database");
});

// Check if database file exists and is accessible
const fs = require("fs");
if (!fs.existsSync(dbPath)) {
  console.error("❌ Database file does not exist at:", dbPath);
  console.log("📋 Please run: npm run init");
  process.exit(1);
}

async function runDebug() {
  console.log("\n📊 CHECKING DATABASE STRUCTURE...");
  
  // Check if tables exist
  const tables = ['grades', 'teachers', 'classes', 'learners', 'meritTypes', 'merits'];
  
  for (const table of tables) {
    try {
      const count = await new Promise((resolve, reject) => {
        db.get(`SELECT COUNT(*) as count FROM ${table}`, [], (err, row) => {
          if (err) reject(err);
          else resolve(row.count);
        });
      });
      
      console.log(`✅ ${table}: ${count} records`);
      
      // Show sample data for each table
      if (count > 0) {
        const sample = await new Promise((resolve, reject) => {
          db.all(`SELECT * FROM ${table} LIMIT 3`, [], (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
          });
        });
        
        console.log(`   📄 Sample data:`, sample);
      }
    } catch (err) {
      console.log(`❌ ${table}: ERROR - ${err.message}`);
    }
  }

  console.log("\n🔗 CHECKING RELATIONSHIPS...");
  
  try {
    // Check learners with all relationships
    const learnersWithRelations = await new Promise((resolve, reject) => {
      db.all(`
        SELECT 
          l.id, l.firstName, l.lastName,
          l.gradeID, g.name as gradeName,
          l.classNR, l.teacherID,
          t.firstName as teacherFirstName, t.lastName as teacherLastName,
          COUNT(m.id) as meritCount,
          COALESCE(SUM(m.points), 0) as totalPoints
        FROM learners l
        LEFT JOIN grades g ON l.gradeID = g.id
        LEFT JOIN teachers t ON l.teacherID = t.id
        LEFT JOIN merits m ON l.id = m.learnerID
        GROUP BY l.id
        LIMIT 5
      `, [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
    
    console.log("📚 Learners with relationships:", learnersWithRelations);
    
  } catch (err) {
    console.error("❌ Error checking relationships:", err.message);
  }

  console.log("\n🏆 TESTING API ENDPOINTS LOGIC...");
  
  try {
    // Test the exact query used by /api/learners endpoint
    const apiLearners = await new Promise((resolve, reject) => {
      db.all(`
        SELECT 
          l.id,
          l.firstName,
          l.lastName,
          l.firstName || ' ' || l.lastName as name,
          l.gradeID,
          g.name as grade,
          l.classNR as class,
          l.teacherID,
          t.firstName || ' ' || t.lastName as teacher,
          COALESCE(SUM(m.points), 0) as points
        FROM learners l
        LEFT JOIN grades g ON l.gradeID = g.id
        LEFT JOIN teachers t ON l.teacherID = t.id
        LEFT JOIN merits m ON l.id = m.learnerID
        GROUP BY l.id, l.firstName, l.lastName, l.gradeID, g.name, l.classNR, l.teacherID, t.firstName, t.lastName
        ORDER BY l.lastName, l.firstName
      `, [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
    
    console.log("🌐 API Learners query result:", apiLearners);
    
    // Test stats queries
    const stats = {};
    const statQueries = {
      totalLearners: "SELECT COUNT(*) as count FROM learners",
      totalTeachers: "SELECT COUNT(*) as count FROM teachers", 
      totalMerits: "SELECT COUNT(*) as count FROM merits",
      totalPoints: "SELECT COALESCE(SUM(points), 0) as total FROM merits"
    };
    
    for (const [key, query] of Object.entries(statQueries)) {
      try {
        const result = await new Promise((resolve, reject) => {
          db.get(query, [], (err, row) => {
            if (err) reject(err);
            else resolve(row);
          });
        });
        stats[key] = result;
      } catch (err) {
        stats[key] = { error: err.message };
      }
    }
    
    console.log("📈 Stats query results:", stats);
    
  } catch (err) {
    console.error("❌ Error testing API logic:", err.message);
  }

  console.log("\n🛠️  RECOMMENDATIONS:");
  
  // Check for common issues
  const learnerCount = await new Promise((resolve, reject) => {
    db.get("SELECT COUNT(*) as count FROM learners", [], (err, row) => {
      if (err) reject(err);
      else resolve(row.count);
    });
  });
  
  if (learnerCount === 0) {
    console.log("⚠️  No learners found in database!");
    console.log("   📝 Solution options:");
    console.log("   1. Import your Excel data: npm run import");
    console.log("   2. Add sample data via the dashboard 'Load Sample Data' button");
    console.log("   3. Manually add learners via the API or dashboard");
  }

  const meritTypeCount = await new Promise((resolve, reject) => {
    db.get("SELECT COUNT(*) as count FROM meritTypes", [], (err, row) => {
      if (err) reject(err);
      else resolve(row.count);
    });
  });
  
  if (meritTypeCount === 0) {
    console.log("⚠️  No merit types found!");
    console.log("   📝 Merit types should have been created during init");
    console.log("   💡 Try running: npm run init");
  }

  console.log("\n✨ Debug complete!");
  
  db.close();
}

runDebug().catch(err => {
  console.error("💥 Debug failed:", err);
  process.exit(1);
});