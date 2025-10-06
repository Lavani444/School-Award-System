// server/server.js - Complete Updated Backend for Simplified Merit System
const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;

// Enhanced CORS configuration
app.use(cors({
    origin: ['http://localhost:3000', 'http://localhost:8080', 'http://127.0.0.1:3000', 'http://127.0.0.1:8080'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));

// Enhanced logging middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});

// Paths configuration
const publicPath = path.join(__dirname, "..", "public");
const dbPath = path.join(__dirname, "..", "data", "silviesclub.db");

console.log("Server configuration:");
console.log("- Serving static files from:", publicPath);
console.log("- Database path:", dbPath);
console.log("- Port:", PORT);

// Create directories if they don't exist
if (!fs.existsSync(publicPath)) {
    fs.mkdirSync(publicPath, { recursive: true });
}

// Serve static files
app.use(express.static(publicPath, {
    setHeaders: (res, path) => {
        if (path.endsWith('.css')) {
            res.setHeader('Content-Type', 'text/css');
        } else if (path.endsWith('.js')) {
            res.setHeader('Content-Type', 'application/javascript');
        } else if (path.endsWith('.html')) {
            res.setHeader('Content-Type', 'text/html');
        }
    }
}));

// ==================== DATABASE CONNECTION ====================

let db = null;

function initializeDatabase() {
    return new Promise((resolve, reject) => {
        if (!fs.existsSync(dbPath)) {
            console.error("Database file not found at:", dbPath);
            console.error("Please run: npm run init");
            reject(new Error("Database file not found. Run 'npm run init' first."));
            return;
        }

        db = new sqlite3.Database(dbPath, (err) => {
            if (err) {
                console.error("Database connection failed:", err.message);
                reject(err);
            } else {
                console.log("Connected to SQLite database successfully");
                
                // Test the connection
                db.get("SELECT 1 as test", (testErr) => {
                    if (testErr) {
                        console.error("Database test query failed:", testErr.message);
                        reject(testErr);
                    } else {
                        console.log("Database connection verified");
                        resolve(db);
                    }
                });
            }
        });
    });
}

// Enhanced database query wrapper
function dbQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
        if (!db) {
            reject(new Error("Database not connected"));
            return;
        }

        console.log(`Executing SQL: ${sql.substring(0, 100)}${sql.length > 100 ? '...' : ''}`);
        if (params.length > 0) console.log(`Parameters:`, params);

        if (sql.trim().toUpperCase().startsWith('SELECT') || sql.trim().toUpperCase().startsWith('WITH')) {
            db.all(sql, params, (err, rows) => {
                if (err) {
                    console.error("Query error:", err.message);
                    reject(err);
                } else {
                    console.log(`Query returned ${rows.length} rows`);
                    resolve(rows);
                }
            });
        } else {
            db.run(sql, params, function(err) {
                if (err) {
                    console.error("Query error:", err.message);
                    reject(err);
                } else {
                    console.log(`Query affected ${this.changes} rows, lastID: ${this.lastID}`);
                    resolve({ lastID: this.lastID, changes: this.changes });
                }
            });
        }
    });
}

// ==================== HELPER FUNCTIONS ====================

// Calculate and update student's total merits and club
async function updateStudentMeritsAndClub(studentId) {
    try {
        console.log(`Updating merits and club for student ID: ${studentId}`);
        
        // Calculate total merits
        const totalResult = await dbQuery(`
            SELECT COALESCE(SUM(Count), 0) as total 
            FROM current_merits 
            WHERE LearnerID = ?
        `, [studentId]);
        
        const totalMerits = totalResult[0].total;
        console.log(`Student ${studentId} total merits: ${totalMerits}`);
        
        // Determine club based on total merits
        let currentClub = 'No Club';
        if (totalMerits >= 225) {
            currentClub = 'White Club - Excellence';
        } else if (totalMerits >= 125) {
            currentClub = 'Red Club - Integrity';
        } else if (totalMerits >= 50) {
            currentClub = 'Blue Club - Perseverance';
        }
        
        console.log(`Student ${studentId} club: ${currentClub}`);
        
        // Update student record
        await dbQuery(
            "UPDATE learners SET TotalMerits = ?, CurrentClub = ? WHERE id = ?",
            [totalMerits, currentClub, studentId]
        );
        
        return { totalMerits, currentClub };
        
    } catch (error) {
        console.error("Error updating student merits and club:", error);
        throw error;
    }
}

// ==================== API ENDPOINTS ====================

// Health check endpoint
app.get("/api/health", async (req, res) => {
    try {
        if (!db) {
            return res.status(503).json({
                status: "ERROR",
                database: "Disconnected",
                timestamp: new Date().toISOString(),
                error: "Database not initialized"
            });
        }

        await dbQuery("SELECT 1 as test");
        
        res.json({
            status: "OK",
            database: "Connected",
            timestamp: new Date().toISOString(),
            version: "2.0.0 - Simplified Merit System"
        });
    } catch (error) {
        console.error("Health check error:", error);
        res.status(503).json({
            status: "ERROR",
            database: "Error: " + error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Enhanced statistics endpoint
app.get("/api/stats", async (req, res) => {
    try {
        console.log("Loading dashboard statistics...");
        
        const [learners, teachers, merits, totalMerits, clubs] = await Promise.all([
            dbQuery("SELECT COUNT(*) as count FROM learners"),
            dbQuery("SELECT COUNT(*) as count FROM teachers"),
            dbQuery("SELECT COUNT(*) as count FROM current_merits"),
            dbQuery("SELECT COALESCE(SUM(Count), 0) as total FROM current_merits"),
            dbQuery(`
                SELECT 
                    l.CurrentClub,
                    COUNT(*) as count
                FROM learners l 
                WHERE l.CurrentClub != 'No Club'
                GROUP BY l.CurrentClub
            `)
        ]);

        const clubStats = {};
        clubs.forEach(club => {
            clubStats[club.CurrentClub] = club.count;
        });

        const stats = {
            totalLearners: { count: learners[0]?.count || 0 },
            totalTeachers: { count: teachers[0]?.count || 0 },
            totalMeritEntries: { count: merits[0]?.count || 0 },
            totalMeritsAwarded: { total: totalMerits[0]?.total || 0 },
            clubDistribution: clubStats
        };

        console.log("Statistics loaded:", stats);
        res.json(stats);
        
    } catch (error) {
        console.error("Stats endpoint error:", error);
        res.status(500).json({ 
            error: error.message,
            totalLearners: { count: 0 },
            totalTeachers: { count: 0 },
            totalMeritEntries: { count: 0 },
            totalMeritsAwarded: { total: 0 },
            clubDistribution: {}
        });
    }
});

// Enhanced learners endpoint with merit information
app.get("/api/learners", async (req, res) => {
    try {
        console.log("Loading learners...");
        const searchName = req.query.search || "";
        const gradeFilter = req.query.grade;
        const classFilter = req.query.class;
        const teacherFilter = req.query.teacher;
        const clubFilter = req.query.club;

        let sql = `
            SELECT 
                l.id,
                l.firstName,
                l.lastName,
                l.firstName || ' ' || l.lastName as name,
                l.gradeID,
                COALESCE(g.name, 'No Grade') as grade,
                COALESCE(l.classNR, '') as class,
                l.teacherID,
                COALESCE(t.firstName || ' ' || t.lastName, 'No Teacher') as teacher,
                COALESCE(l.TotalMerits, 0) as totalMerits,
                COALESCE(l.CurrentClub, 'No Club') as currentClub
            FROM learners l
            LEFT JOIN grades g ON l.gradeID = g.id
            LEFT JOIN teachers t ON l.teacherID = t.id
        `;

        const params = [];
        const conditions = [];

        if (searchName) {
            conditions.push("(l.firstName || ' ' || l.lastName) LIKE ?");
            params.push(`%${searchName}%`);
        }

        if (gradeFilter && gradeFilter !== '') {
            conditions.push("l.gradeID = ?");
            params.push(gradeFilter);
        }

        if (classFilter) {
            conditions.push("l.classNR LIKE ?");
            params.push(`%${classFilter}%`);
        }

        if (teacherFilter && teacherFilter !== '') {
            conditions.push("l.teacherID = ?");
            params.push(teacherFilter);
        }

        if (clubFilter && clubFilter !== '') {
            conditions.push("l.CurrentClub = ?");
            params.push(clubFilter);
        }

        if (conditions.length > 0) {
            sql += " WHERE " + conditions.join(" AND ");
        }

        sql += " ORDER BY l.lastName, l.firstName";

        const rows = await dbQuery(sql, params);
        console.log(`Found ${rows.length} learners`);
        res.json(rows);
        
    } catch (error) {
        console.error("Learners endpoint error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Get learners by grade/class for group assignment
app.get("/api/learners/by-grade/:gradeId", async (req, res) => {
    try {
        const gradeId = req.params.gradeId;
        const classNR = req.query.class;
        
        let sql = `
            SELECT 
                l.id,
                l.firstName,
                l.lastName,
                l.firstName || ' ' || l.lastName as name,
                l.classNR,
                COALESCE(l.TotalMerits, 0) as totalMerits,
                COALESCE(l.CurrentClub, 'No Club') as currentClub
            FROM learners l
            WHERE l.gradeID = ?
        `;
        
        const params = [gradeId];
        
        if (classNR) {
            sql += " AND l.classNR = ?";
            params.push(classNR);
        }
        
        sql += " ORDER BY l.lastName, l.firstName";
        
        const students = await dbQuery(sql, params);
        res.json(students);
        
    } catch (error) {
        console.error("Get learners by grade error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Add new learner
app.post("/api/learners", async (req, res) => {
    try {
        console.log("Adding new learner:", req.body);
        const { firstName, lastName, gradeID, classNR, teacherID } = req.body;

        if (!firstName || !lastName) {
            return res.status(400).json({ error: "firstName and lastName are required" });
        }

        const result = await dbQuery(
            "INSERT INTO learners (firstName, lastName, gradeID, classNR, teacherID, TotalMerits, CurrentClub) VALUES (?, ?, ?, ?, ?, 0, 'No Club')",
            [
                firstName.trim(), 
                lastName.trim(), 
                gradeID && gradeID !== '' ? gradeID : null, 
                classNR && classNR !== '' ? classNR.trim() : null, 
                teacherID && teacherID !== '' ? teacherID : null
            ]
        );

        console.log("Learner added successfully with ID:", result.lastID);
        res.json({ 
            success: true, 
            id: result.lastID,
            message: "Learner added successfully" 
        });
    } catch (error) {
        console.error("Add learner error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Delete learner
app.delete("/api/learners/:id", async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        console.log("Deleting learner with ID:", id);
        
        if (isNaN(id)) {
            return res.status(400).json({ error: "Invalid learner ID" });
        }
        
        // Delete related merits first (CASCADE should handle this, but being explicit)
        await dbQuery("DELETE FROM current_merits WHERE LearnerID = ?", [id]);
        
        // Then delete learner
        const result = await dbQuery("DELETE FROM learners WHERE id = ?", [id]);
        
        if (result.changes > 0) {
            console.log("Learner deleted successfully");
            res.json({ success: true, message: "Learner deleted successfully" });
        } else {
            res.status(404).json({ error: "Learner not found" });
        }
    } catch (error) {
        console.error("Delete learner error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Teachers endpoint
app.get("/api/teachers", async (req, res) => {
    try {
        console.log("Loading teachers...");
        const searchName = req.query.search || "";

        let sql = `
            SELECT 
                id, firstName, lastName, 
                firstName || ' ' || lastName as name
            FROM teachers
        `;
        
        const params = [];
        if (searchName) {
            sql += " WHERE (firstName || ' ' || lastName) LIKE ?";
            params.push(`%${searchName}%`);
        }
        
        sql += " ORDER BY lastName, firstName";

        const rows = await dbQuery(sql, params);
        console.log(`Found ${rows.length} teachers`);
        res.json(rows);
        
    } catch (error) {
        console.error("Teachers endpoint error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Grades endpoint
app.get("/api/grades", async (req, res) => {
    try {
        console.log("Loading grades...");
        const rows = await dbQuery("SELECT id, name FROM grades ORDER BY name");
        console.log(`Found ${rows.length} grades`);
        res.json(rows);
    } catch (error) {
        console.error("Grades endpoint error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Merit codes directory endpoint
app.get("/api/merit-codes", async (req, res) => {
    try {
        console.log("Loading merit codes...");
        const category = req.query.category;
        
        let sql = "SELECT MeritCode, Category, Description FROM merit_codes";
        let params = [];
        
        if (category) {
            sql += " WHERE Category = ?";
            params.push(category);
        }
        
        sql += " ORDER BY MeritCode";
        
        const codes = await dbQuery(sql, params);
        console.log(`Found ${codes.length} merit codes`);
        res.json(codes);
        
    } catch (error) {
        console.error("Merit codes endpoint error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Get merit code categories
app.get("/api/merit-categories", async (req, res) => {
    try {
        const categories = await dbQuery(
            "SELECT DISTINCT Category FROM merit_codes ORDER BY Category"
        );
        res.json(categories.map(c => c.Category));
    } catch (error) {
        console.error("Merit categories error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Get specific merit code
app.get("/api/merit-code/:code", async (req, res) => {
    try {
        const code = parseInt(req.params.code);
        if (isNaN(code)) {
            return res.status(400).json({ error: "Invalid merit code" });
        }
        
        const merit = await dbQuery(
            "SELECT * FROM merit_codes WHERE MeritCode = ?", 
            [code]
        );
        
        if (merit.length === 0) {
            return res.status(404).json({ error: "Merit code not found" });
        }
        
        res.json(merit[0]);
        
    } catch (error) {
        console.error("Get merit code error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Get student's merit history
app.get("/api/student/:id/merits", async (req, res) => {
    try {
        const studentId = parseInt(req.params.id);
        
        if (isNaN(studentId)) {
            return res.status(400).json({ error: "Invalid student ID" });
        }
        
        const merits = await dbQuery(`
            SELECT 
                cm.MeritCode,
                mc.Description,
                mc.Category,
                cm.Count,
                cm.LastAwarded
            FROM current_merits cm
            JOIN merit_codes mc ON cm.MeritCode = mc.MeritCode
            WHERE cm.LearnerID = ?
            ORDER BY cm.Count DESC, mc.MeritCode
        `, [studentId]);
        
        // Get student info
        const student = await dbQuery(
            "SELECT firstName, lastName, TotalMerits, CurrentClub FROM learners WHERE id = ?",
            [studentId]
        );
        
        if (student.length === 0) {
            return res.status(404).json({ error: "Student not found" });
        }
        
        res.json({
            student: student[0],
            merits: merits,
            totalMerits: student[0].TotalMerits,
            currentClub: student[0].CurrentClub
        });
        
    } catch (error) {
        console.error("Get student merits error:", error);
        res.status(500).json({ error: error.message });
    }
});

// SINGLE MERIT ASSIGNMENT
app.post("/api/assign-merit", async (req, res) => {
    try {
        console.log("Assigning single merit:", req.body);
        const { learner_id, merit_code, teacher_id } = req.body;

        // Validation
        if (!learner_id || !merit_code) {
            return res.status(400).json({ 
                success: false,
                error: "learner_id and merit_code are required" 
            });
        }

        const learnerID = parseInt(learner_id);
        const meritCode = parseInt(merit_code);
        const teacherID = teacher_id ? parseInt(teacher_id) : null;

        if (isNaN(learnerID) || isNaN(meritCode)) {
            return res.status(400).json({ 
                success: false,
                error: "Invalid ID format" 
            });
        }

        // Verify learner exists
        const learner = await dbQuery(
            "SELECT id, firstName, lastName FROM learners WHERE id = ?", 
            [learnerID]
        );
        if (learner.length === 0) {
            return res.status(404).json({ 
                success: false,
                error: "Learner not found" 
            });
        }

        // Verify merit code exists
        const meritCodeData = await dbQuery(
            "SELECT MeritCode, Description, Category FROM merit_codes WHERE MeritCode = ?", 
            [meritCode]
        );
        if (meritCodeData.length === 0) {
            return res.status(404).json({ 
                success: false,
                error: "Merit code not found" 
            });
        }

        // Insert or update current_merits
        await dbQuery(`
            INSERT INTO current_merits (LearnerID, MeritCode, Count, LastAwarded) 
            VALUES (?, ?, 1, CURRENT_TIMESTAMP)
            ON CONFLICT(LearnerID, MeritCode) 
            DO UPDATE SET 
                Count = Count + 1, 
                LastAwarded = CURRENT_TIMESTAMP
        `, [learnerID, meritCode]);

        // Update student's total merits and club
        const { totalMerits, currentClub } = await updateStudentMeritsAndClub(learnerID);

        console.log("Merit assigned successfully");

        res.json({ 
            success: true,
            message: "Merit assigned successfully",
            merit: {
                code: meritCode,
                description: meritCodeData[0].Description,
                category: meritCodeData[0].Category,
                learner: `${learner[0].firstName} ${learner[0].lastName}`,
                learnerID: learner[0].id
            },
            updated: {
                totalMerits,
                currentClub
            }
        });

    } catch (error) {
        console.error("Assign merit error:", error);
        res.status(500).json({ 
            success: false,
            error: error.message
        });
    }
});

// GROUP MERIT ASSIGNMENT
app.post("/api/assign-group-merit", async (req, res) => {
    try {
        console.log("Assigning group merit:", req.body);
        const { merit_code, students, teacher_id } = req.body;
        
        // Validation
        if (!merit_code || !students || !Array.isArray(students) || students.length === 0) {
            return res.status(400).json({ 
                success: false,
                error: "merit_code and students array are required" 
            });
        }
        
        const meritCode = parseInt(merit_code);
        if (isNaN(meritCode)) {
            return res.status(400).json({ 
                success: false,
                error: "Invalid merit code" 
            });
        }
        
        // Verify merit code exists
        const meritCodeData = await dbQuery(
            "SELECT MeritCode, Description, Category FROM merit_codes WHERE MeritCode = ?", 
            [meritCode]
        );
        
        if (meritCodeData.length === 0) {
            return res.status(400).json({ 
                success: false,
                error: "Merit code not found" 
            });
        }
        
        let successCount = 0;
        let errors = [];
        
        // Begin transaction
        await dbQuery("BEGIN TRANSACTION");
        
        try {
            // Assign merit to each student
            for (const studentId of students) {
                try {
                    const learnerID = parseInt(studentId);
                    if (isNaN(learnerID)) {
                        errors.push({ studentId, error: "Invalid student ID" });
                        continue;
                    }
                    
                    // Insert or update current_merits
                    await dbQuery(`
                        INSERT INTO current_merits (LearnerID, MeritCode, Count, LastAwarded) 
                        VALUES (?, ?, 1, CURRENT_TIMESTAMP)
                        ON CONFLICT(LearnerID, MeritCode) 
                        DO UPDATE SET 
                            Count = Count + 1, 
                            LastAwarded = CURRENT_TIMESTAMP
                    `, [learnerID, meritCode]);
                    
                    // Update student total merits and club
                    await updateStudentMeritsAndClub(learnerID);
                    successCount++;
                    
                } catch (error) {
                    errors.push({ studentId, error: error.message });
                }
            }
            
            await dbQuery("COMMIT");
            
            console.log(`Group merit assignment completed: ${successCount} successful, ${errors.length} errors`);
            
            res.json({
                success: true,
                message: `Merit ${meritCode} assigned to ${successCount} students`,
                merit: {
                    code: meritCode,
                    description: meritCodeData[0].Description,
                    category: meritCodeData[0].Category
                },
                results: {
                    assigned: successCount,
                    errors: errors.length,
                    total: students.length
                },
                errors: errors
            });
            
        } catch (transactionError) {
            await dbQuery("ROLLBACK");
            console.error("Group merit assignment transaction failed:", transactionError);
            res.status(500).json({
                success: false,
                error: "Group assignment failed: " + transactionError.message
            });
        }
        
    } catch (error) {
        console.error("Group merit assignment error:", error);
        res.status(500).json({ 
            success: false,
            error: error.message
        });
    }
});

// Enhanced leaderboard endpoint
app.get("/api/leaderboard", async (req, res) => {
    try {
        console.log("Loading leaderboard...");
        const limit = Math.min(parseInt(req.query.limit || "10", 10), 50);
        const club = req.query.club;

        let sql = `
            SELECT
                l.id,
                l.firstName || ' ' || l.lastName as name,
                COALESCE(g.name, 'No Grade') as grade,
                COALESCE(l.classNR, 'No Class') as class,
                COALESCE(t.firstName || ' ' || t.lastName, 'No Teacher') as teacher,
                COALESCE(l.TotalMerits, 0) as totalMerits,
                COALESCE(l.CurrentClub, 'No Club') as currentClub
            FROM learners l
            LEFT JOIN grades g ON l.gradeID = g.id
            LEFT JOIN teachers t ON l.teacherID = t.id
        `;
        
        const params = [];
        if (club && club !== '' && club !== 'all') {
            sql += " WHERE l.CurrentClub = ?";
            params.push(club);
        }
        
        sql += " ORDER BY l.TotalMerits DESC, l.lastName, l.firstName LIMIT ?";
        params.push(limit);

        const rows = await dbQuery(sql, params);
        console.log(`Leaderboard loaded with ${rows.length} entries`);
        res.json(rows);
        
    } catch (error) {
        console.error("Leaderboard endpoint error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Get clubs information
app.get("/api/clubs", async (req, res) => {
    try {
        const clubs = await dbQuery("SELECT * FROM clubs ORDER BY MinMerits");
        res.json(clubs);
    } catch (error) {
        console.error("Clubs endpoint error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Get classes for a specific grade
app.get("/api/classes/:gradeId", async (req, res) => {
    try {
        const gradeId = parseInt(req.params.gradeId);
        const classes = await dbQuery(
            "SELECT DISTINCT classNR FROM learners WHERE gradeID = ? AND classNR IS NOT NULL ORDER BY classNR",
            [gradeId]
        );
        res.json(classes.map(c => c.classNR));
    } catch (error) {
        console.error("Classes endpoint error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Recent merit activity
app.get("/api/recent-merits", async (req, res) => {
    try {
        console.log("Loading recent merit activity...");
        const limit = parseInt(req.query.limit || "20", 10);
        
        const sql = `
            SELECT 
                cm.id,
                cm.LearnerID,
                l.firstName || ' ' || l.lastName as learnerName,
                cm.MeritCode,
                mc.Description as meritDescription,
                mc.Category as meritCategory,
                cm.Count,
                cm.LastAwarded as dateAwarded
            FROM current_merits cm
            JOIN learners l ON cm.LearnerID = l.id
            JOIN merit_codes mc ON cm.MeritCode = mc.MeritCode
            ORDER BY cm.LastAwarded DESC
            LIMIT ?
        `;

        const rows = await dbQuery(sql, [limit]);
        console.log(`Found ${rows.length} recent merit activities`);
        res.json(rows);
        
    } catch (error) {
        console.error("Recent merits endpoint error:", error);
        res.status(500).json({ error: error.message });
    }
});

// Debug endpoint - helpful for troubleshooting
app.get("/api/debug/data-check", async (req, res) => {
    try {
        const [learners, teachers, grades, meritCodes, currentMerits, clubs] = await Promise.all([
            dbQuery("SELECT COUNT(*) as count FROM learners"),
            dbQuery("SELECT COUNT(*) as count FROM teachers"),
            dbQuery("SELECT COUNT(*) as count FROM grades"),
            dbQuery("SELECT COUNT(*) as count FROM merit_codes"),
            dbQuery("SELECT COUNT(*) as count FROM current_merits"),
            dbQuery("SELECT COUNT(*) as count FROM clubs")
        ]);

        const results = {
            learners: learners[0].count,
            teachers: teachers[0].count,
            grades: grades[0].count,
            meritCodes: meritCodes[0].count,
            currentMerits: currentMerits[0].count,
            clubs: clubs[0].count
        };

        const warnings = [];
        if (results.learners === 0) warnings.push("No learners found");
        if (results.teachers === 0) warnings.push("No teachers found");
        if (results.grades === 0) warnings.push("No grades found");
        if (results.meritCodes === 0) warnings.push("No merit codes found - this will prevent merit assignment");
        if (results.clubs === 0) warnings.push("No clubs defined");

        res.json({
            success: true,
            data: results,
            warnings: warnings,
            canAssignMerits: results.learners > 0 && results.meritCodes > 0
        });
    } catch (error) {
        console.error("Data check error:", error);
        res.status(500).json({ 
            success: false,
            error: error.message 
        });
    }
});

// Serve index.html for root
app.get("/", (req, res) => {
    const indexPath = path.join(publicPath, "index.html");
    console.log("Looking for index.html at:", indexPath);
    
    if (fs.existsSync(indexPath)) {
        console.log("Serving index.html from:", indexPath);
        res.sendFile(indexPath);
    } else {
        console.log("index.html not found, serving setup page");
        res.status(200).send(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Silvies Club Dashboard - Setup Required</title>
                <style>
                    body { 
                        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
                        padding: 20px; 
                        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                        min-height: 100vh;
                        margin: 0;
                        color: white;
                    }
                    .container { 
                        max-width: 800px; 
                        margin: 0 auto; 
                        background: rgba(255,255,255,0.1); 
                        padding: 30px; 
                        border-radius: 15px; 
                        backdrop-filter: blur(10px);
                        box-shadow: 0 8px 32px rgba(0,0,0,0.2);
                    }
                    h1 { color: white; margin-bottom: 20px; }
                    .status { 
                        padding: 15px; 
                        margin: 15px 0; 
                        border-radius: 8px; 
                        border: 1px solid rgba(255,255,255,0.2);
                    }
                    .success { background: rgba(76, 175, 80, 0.2); }
                    .warning { background: rgba(255, 152, 0, 0.2); }
                    .info { background: rgba(33, 150, 243, 0.2); }
                    .links a { 
                        display: inline-block; 
                        margin: 8px 15px 8px 0; 
                        padding: 10px 20px; 
                        background: rgba(255,255,255,0.2); 
                        color: white; 
                        text-decoration: none; 
                        border-radius: 25px; 
                        border: 1px solid rgba(255,255,255,0.3);
                        transition: all 0.3s ease;
                    }
                    .links a:hover { 
                        background: rgba(255,255,255,0.3);
                        transform: translateY(-2px);
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <h1>🏆 Silvies Club Dashboard - Backend Ready</h1>
                    
                    <div class="status success">
                        ✅ Backend server is running successfully on port ${PORT}
                    </div>
                    
                    <div class="status warning">
                        ⚠️ Frontend files not found in public directory
                    </div>
                    
                    <div class="status info">
                        📁 Server is looking for frontend files at: <br>
                        <code>${publicPath}</code>
                    </div>

                    <p><strong>Server Status:</strong> Online</p>
                    <p><strong>Version:</strong> 2.0.0 - Simplified Merit System</p>
                    <p><strong>Port:</strong> ${PORT}</p>
                    <p><strong>Database:</strong> ${db ? 'Connected ✅' : 'Disconnected ❌'}</p>
                    
                    <div class="links">
                        <a href="/api/health">Health Check</a>
                        <a href="/api/stats">Statistics</a>
                        <a href="/api/merit-codes">Merit Codes</a>
                        <a href="/api/debug/data-check">Debug Info</a>
                    </div>
                </div>
            </body>
            </html>
        `);
    }
});

// API documentation endpoint
app.get("/api", (req, res) => {
    res.json({
        name: "Silvies Club API",
        version: "2.0.0",
        description: "Simplified Merit Management System for Schools",
        endpoints: {
            "GET /api/health": "Health check and connection status",
            "GET /api/stats": "Dashboard statistics",
            "GET /api/debug/data-check": "Database integrity check",
            "GET /api/learners": "Get all learners with filtering",
            "GET /api/learners/by-grade/:gradeId": "Get learners by grade",
            "POST /api/learners": "Add a new learner",
            "DELETE /api/learners/:id": "Delete a learner",
            "GET /api/teachers": "Get all teachers",
            "GET /api/grades": "Get all grades",
            "GET /api/classes/:gradeId": "Get classes for a grade",
            "GET /api/merit-codes": "Get merit codes directory",
            "GET /api/merit-categories": "Get merit categories",
            "GET /api/merit-code/:code": "Get specific merit code",
            "GET /api/student/:id/merits": "Get student's merit history",
            "POST /api/assign-merit": "Assign merit to single student",
            "POST /api/assign-group-merit": "Assign merit to group of students",
            "GET /api/leaderboard": "Get student leaderboard",
            "GET /api/clubs": "Get club definitions",
            "GET /api/recent-merits": "Get recent merit activity"
        },
        features: [
            "1 point per merit (simplified system)",
            "Automatic club assignment (Blue/Red/White)",
            "Group merit assignment by merit code",
            "Merit code directory (101-405)",
            "Real-time leaderboards"
        ],
        timestamp: new Date().toISOString()
    });
});

// Error handling middleware
app.use((error, req, res, next) => {
    console.error("Unhandled error:", error);
    res.status(500).json({
        error: "Internal server error",
        message: error.message,
        timestamp: new Date().toISOString()
    });
});

// 404 handler for API routes
app.use('/api/*', (req, res) => {
    res.status(404).json({
        error: "API endpoint not found",
        path: req.path,
        method: req.method,
        availableEndpoints: [
            "GET /api/health",
            "GET /api/stats", 
            "GET /api/learners",
            "GET /api/merit-codes",
            "POST /api/assign-merit",
            "POST /api/assign-group-merit"
        ]
    });
});

// Catch-all handler for frontend routes (SPA support)
app.get('*', (req, res) => {
    const indexPath = path.join(publicPath, "index.html");
    if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
    } else {
        res.redirect('/');
    }
});

// Graceful shutdown handling
process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

function gracefulShutdown(signal) {
    console.log(`\nReceived ${signal}. Starting graceful shutdown...`);
    
    if (db) {
        db.close((err) => {
            if (err) {
                console.error('Error closing database:', err.message);
            } else {
                console.log('Database connection closed.');
            }
            process.exit(0);
        });
    } else {
        process.exit(0);
    }
}

// Start server
async function startServer() {
    try {
        // Initialize database connection
        await initializeDatabase();
        
        // Start the server
        app.listen(PORT, () => {
            console.log("\n🚀 Silvies Club Server Started Successfully!");
            console.log("==========================================");
            console.log(`📡 Server running on: http://localhost:${PORT}`);
            console.log(`📁 Serving files from: ${publicPath}`);
            console.log(`🗄️ Database: ${dbPath}`);
            console.log(`🔗 API Base: http://localhost:${PORT}/api`);
            console.log("\n📋 Key endpoints:");
            console.log("   • GET  /api/health           - Health check");
            console.log("   • GET  /api/stats            - Dashboard statistics");
            console.log("   • GET  /api/learners         - Get learners");
            console.log("   • GET  /api/merit-codes      - Merit directory");
            console.log("   • POST /api/assign-merit     - Single merit assignment");
            console.log("   • POST /api/assign-group-merit - Group merit assignment");
            console.log("   • GET  /api/leaderboard      - View leaderboard");
            console.log("\n💡 Features:");
            console.log("   • Simplified merit system (1 point each)");
            console.log("   • Group assignment by merit code");
            console.log("   • Automatic club calculation");
            console.log("   • Merit codes 101-405");
            console.log("\n🔧 Need help? Visit /api for API documentation");
        });
        
    } catch (error) {
        console.error("\n❌ Failed to start server:", error.message);
        console.error("💡 Make sure you've run the database setup");
        process.exit(1);
    }
}

// Start the server
startServer();