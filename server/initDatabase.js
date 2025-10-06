// server/initDatabase.js - Initialize Database for Simplified Merit System
const sqlite3 = require("sqlite3").verbose();
const fs = require("fs");
const path = require("path");

// Paths
const dbPath = path.join(__dirname, "..", "data", "silviesclub.db");
const schemaPath = path.join(__dirname, "..", "data", "schema.sql");

console.log("🚀 Initializing Silvies Club Database");
console.log("===================================");
console.log("Database path:", dbPath);
console.log("Schema path:", schemaPath);

// Create data directory if it doesn't exist
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
    console.log("📁 Creating data directory...");
    fs.mkdirSync(dataDir, { recursive: true });
}

// Remove existing database if it exists
if (fs.existsSync(dbPath)) {
    console.log("🗑️ Removing existing database...");
    fs.unlinkSync(dbPath);
}

// Database connection
let db;

function connectToDatabase() {
    return new Promise((resolve, reject) => {
        db = new sqlite3.Database(dbPath, (err) => {
            if (err) {
                console.error("❌ Database connection failed:", err.message);
                reject(err);
            } else {
                console.log("✅ Connected to new database");
                resolve(db);
            }
        });
    });
}

// Execute SQL script
function executeSQL(sql) {
    return new Promise((resolve, reject) => {
        db.exec(sql, (err) => {
            if (err) {
                console.error("❌ SQL execution failed:", err.message);
                reject(err);
            } else {
                console.log("✅ SQL executed successfully");
                resolve();
            }
        });
    });
}

// Load and execute schema
async function initializeSchema() {
    try {
        let schemaSQL;
        
        if (fs.existsSync(schemaPath)) {
            console.log("📖 Reading schema from file...");
            schemaSQL = fs.readFileSync(schemaPath, 'utf8');
        } else {
            console.log("📖 Using embedded schema...");
            schemaSQL = getEmbeddedSchema();
        }
        
        console.log("⚙️ Creating database schema...");
        await executeSQL(schemaSQL);
        console.log("✅ Database schema created successfully");
        
    } catch (error) {
        console.error("❌ Schema initialization failed:", error.message);
        throw error;
    }
}

// Embedded schema (fallback if schema.sql file doesn't exist)
function getEmbeddedSchema() {
    return `
        -- Create learners table with merit tracking columns
        CREATE TABLE IF NOT EXISTS learners (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            firstName TEXT NOT NULL,
            lastName TEXT NOT NULL,
            gradeID INTEGER,
            classNR TEXT,
            teacherID INTEGER,
            TotalMerits INTEGER DEFAULT 0,
            CurrentClub TEXT DEFAULT 'No Club',
            FOREIGN KEY (gradeID) REFERENCES grades(id),
            FOREIGN KEY (teacherID) REFERENCES teachers(id)
        );

        -- Create grades table
        CREATE TABLE IF NOT EXISTS grades (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE
        );

        -- Create teachers table
        CREATE TABLE IF NOT EXISTS teachers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            firstName TEXT NOT NULL,
            lastName TEXT NOT NULL
        );

        -- Create merit codes table
        CREATE TABLE IF NOT EXISTS merit_codes (
            MeritCode INTEGER PRIMARY KEY,
            Category TEXT NOT NULL,
            Description TEXT NOT NULL
        );

        -- Create current merits tracking table
        CREATE TABLE IF NOT EXISTS current_merits (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            LearnerID INTEGER NOT NULL,
            MeritCode INTEGER NOT NULL,
            Count INTEGER DEFAULT 1,
            LastAwarded DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (LearnerID) REFERENCES learners(id) ON DELETE CASCADE,
            FOREIGN KEY (MeritCode) REFERENCES merit_codes(MeritCode),
            UNIQUE(LearnerID, MeritCode)
        );

        -- Create clubs definition table
        CREATE TABLE IF NOT EXISTS clubs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ClubName TEXT NOT NULL,
            Description TEXT NOT NULL,
            MinMerits INTEGER NOT NULL,
            MaxMerits INTEGER NOT NULL
        );

        -- Insert default clubs
        INSERT OR REPLACE INTO clubs (ClubName, Description, MinMerits, MaxMerits) VALUES
        ('Blue Club', 'Perseverance', 50, 124),
        ('Red Club', 'Integrity', 125, 224),
        ('White Club', 'Excellence', 225, 999999);

        -- Insert default grades
        INSERT OR IGNORE INTO grades (name) VALUES 
        ('Grade 8'), ('Grade 9'), ('Grade 10'), ('Grade 11'), ('Grade 12');

        -- Insert merit codes
        INSERT OR REPLACE INTO merit_codes (MeritCode, Category, Description) VALUES
        (101, 'Academic', 'Consistent class participation (report end of term)'),
        (102, 'Academic', 'Positive attitude towards schoolwork (report end of term)'),
        (103, 'Academic', 'Neat, up to date workbook per term'),
        (104, 'Academic', 'No tardiness for class per term'),
        (105, 'Academic', 'Classroom clean up'),
        (201, 'Sports', 'Participation in sporting code (per season)'),
        (202, 'Culture', 'Participating in culture event (per season)'),
        (203, 'Sports', 'Regular attendance at practice (per season)'),
        (205, 'Culture', 'Participation in co-curricular events (per season)'),
        (206, 'Sports', 'Team captain (per season)'),
        (207, 'Sports', 'Team manager (per season)'),
        (208, 'Sports', 'Extramural activities (provincial)'),
        (209, 'Sports', 'Extramural activities (national)'),
        (301, 'Values', 'Displaying school values'),
        (302, 'Values', 'Assisting fellow learner'),
        (303, 'Attendance', '100% school attendance for the term'),
        (304, 'Attendance', '100% school attendance for the year'),
        (305, 'Values', 'Demonstrating leadership'),
        (306, 'Values', 'Volunteer/Service to school'),
        (307, 'Academic', 'Reading most books in grade per term'),
        (308, 'Values', 'Neat uniform (by tutor per term)'),
        (310, 'Behavior', 'Handling conflict/Walking away'),
        (311, 'Behavior', 'Reporting offenders/negative behaviour'),
        (401, 'Achievement', 'Top 10 per term (tutor)'),
        (402, 'Achievement', 'Top achiever per formal assessment'),
        (403, 'Achievement', '10% above grade average per subject per term (tutor)'),
        (404, 'Achievement', '10% improvement on subject per term (tutor)'),
        (405, 'Achievement', '5% improvement on subject per term (tutor)');

        -- Create indexes for better performance
        CREATE INDEX IF NOT EXISTS idx_learners_grade ON learners(gradeID);
        CREATE INDEX IF NOT EXISTS idx_learners_teacher ON learners(teacherID);
        CREATE INDEX IF NOT EXISTS idx_current_merits_learner ON current_merits(LearnerID);
        CREATE INDEX IF NOT EXISTS idx_current_merits_code ON current_merits(MeritCode);
        CREATE INDEX IF NOT EXISTS idx_merit_codes_category ON merit_codes(Category);
    `;
}

// Verify database structure
async function verifyDatabase() {
    try {
        console.log("🔍 Verifying database structure...");
        
        const tables = ['learners', 'teachers', 'grades', 'merit_codes', 'current_merits', 'clubs'];
        
        for (const table of tables) {
            const result = await new Promise((resolve, reject) => {
                db.get(`SELECT COUNT(*) as count FROM ${table}`, (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                });
            });
            console.log(`✅ Table ${table}: ${result.count} records`);
        }
        
        // Check merit codes
        const meritCodes = await new Promise((resolve, reject) => {
            db.all("SELECT Category, COUNT(*) as count FROM merit_codes GROUP BY Category ORDER BY Category", (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
        
        console.log("\n📋 Merit Codes by Category:");
        meritCodes.forEach(cat => {
            console.log(`   • ${cat.Category}: ${cat.count} codes`);
        });
        
        console.log("\n✅ Database verification completed");
        
    } catch (error) {
        console.error("❌ Database verification failed:", error.message);
        throw error;
    }
}

// Main initialization function
async function initializeDatabase() {
    try {
        console.log("\n🚀 Starting database initialization...\n");
        
        // Connect to database
        await connectToDatabase();
        
        // Initialize schema
        await initializeSchema();
        
        // Verify database structure
        await verifyDatabase();
        
        console.log("\n🎉 Database initialization completed successfully!");
        console.log("\n💡 Next steps:");
        console.log("   1. Place your silvies_data.xlsx file in the data/ folder");
        console.log("   2. Run: npm run import");
        console.log("   3. Run: npm start");
        console.log("\n🔗 Database ready at:", dbPath);
        
    } catch (error) {
        console.error("\n💥 Database initialization failed:", error.message);
        console.error("Stack trace:", error.stack);
        process.exit(1);
    } finally {
        if (db) {
            db.close((err) => {
                if (err) {
                    console.error('Error closing database:', err.message);
                } else {
                    console.log('📁 Database connection closed');
                }
                process.exit(0);
            });
        }
    }
}

// Handle process termination
process.on('SIGINT', () => {
    console.log('\n⏹️ Initialization interrupted by user');
    if (db) {
        db.close();
    }
    process.exit(0);
});

process.on('uncaughtException', (error) => {
    console.error('💥 Uncaught Exception:', error);
    if (db) {
        db.close();
    }
    process.exit(1);
});

// Run the initialization
initializeDatabase();