// database_fix.js - Run this to fix database schema issues
const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const dbPath = path.join(__dirname, "..", "data", "silviesclub.db");

console.log("🔧 Fixing database schema...");

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("❌ Database connection failed:", err.message);
    process.exit(1);
  }
  console.log("✅ Connected to database");
});

// Database query wrapper
function dbQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    if (sql.trim().toUpperCase().startsWith('SELECT')) {
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    } else {
      db.run(sql, params, function(err) {
        if (err) reject(err);
        else resolve({ lastID: this.lastID, changes: this.changes });
      });
    }
  });
}

async function fixDatabase() {
  try {
    console.log("🔍 Checking merits table structure...");
    
    // Check current merits table structure
    const columns = await dbQuery("PRAGMA table_info(merits)");
    console.log("Current merits columns:", columns.map(c => c.name));
    
    // Check if dateGiven column exists
    const hasDateGiven = columns.some(col => col.name === 'dateGiven');
    const hasDateAwarded = columns.some(col => col.name === 'dateAwarded');
    
    if (!hasDateGiven && !hasDateAwarded) {
      console.log("➕ Adding dateGiven column...");
      await dbQuery("ALTER TABLE merits ADD COLUMN dateGiven DATETIME DEFAULT CURRENT_TIMESTAMP");
      console.log("✅ Added dateGiven column");
    } else if (hasDateAwarded && !hasDateGiven) {
      // Rename dateAwarded to dateGiven for consistency
      console.log("🔄 Renaming dateAwarded to dateGiven...");
      await dbQuery("ALTER TABLE merits RENAME COLUMN dateAwarded TO dateGiven");
      console.log("✅ Renamed column");
    }
    
    // Update existing records without dates
    console.log("🔄 Updating existing records...");
    const result = await dbQuery(
      "UPDATE merits SET dateGiven = CURRENT_TIMESTAMP WHERE dateGiven IS NULL"
    );
    console.log(`✅ Updated ${result.changes} records`);
    
    // Test the stats query
    console.log("🧪 Testing stats queries...");
    const [learners, teachers, merits, points] = await Promise.all([
      dbQuery("SELECT COUNT(*) as count FROM learners"),
      dbQuery("SELECT COUNT(*) as count FROM teachers"),
      dbQuery("SELECT COUNT(*) as count FROM merits"),
      dbQuery("SELECT COALESCE(SUM(points), 0) as total FROM merits")
    ]);
    
    console.log("📊 Current stats:");
    console.log(`  Learners: ${learners[0].count}`);
    console.log(`  Teachers: ${teachers[0].count}`);
    console.log(`  Merits: ${merits[0].count}`);
    console.log(`  Total Points: ${points[0].total}`);
    
    // If no data, suggest next steps
    if (learners[0].count === 0) {
      console.log("\n⚠️  No learner data found!");
      console.log("💡 Suggested next steps:");
      console.log("   1. Place your Excel file in data/silvies_data.xlsx");
      console.log("   2. Run: npm run import");
      console.log("   3. Or use the 'Load Sample Data' button in the dashboard");
    }
    
    console.log("\n🎉 Database schema fix complete!");
    
  } catch (error) {
    console.error("❌ Fix failed:", error);
  } finally {
    db.close();
  }
}

fixDatabase();