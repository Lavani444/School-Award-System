// server/diagnostic.js - Connection and Database Diagnostic Tool
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

const dbPath = path.join(__dirname, "..", "data", "silviesclub.db");

console.log("🔍 Silvies Club System Diagnostic");
console.log("==================================");
console.log("Database path:", dbPath);

// Check if database file exists
function checkDatabaseFile() {
    console.log("\n1. Checking database file...");
    
    if (!fs.existsSync(dbPath)) {
        console.log("❌ Database file does not exist!");
        console.log("   Please run: npm run init");
        return false;
    }
    
    const stats = fs.statSync(dbPath);
    console.log(`✅ Database file exists (${stats.size} bytes)`);
    return true;
}

// Test database connection
function testDatabaseConnection() {
    return new Promise((resolve) => {
        console.log("\n2. Testing database connection...");
        
        const db = new sqlite3.Database(dbPath, (err) => {
            if (err) {
                console.log("❌ Database connection failed:", err.message);
                resolve(false);
            } else {
                console.log("✅ Database connection successful");
                
                // Test a simple query
                db.get("SELECT 1 as test", [], (err, row) => {
                    if (err) {
                        console.log("❌ Database query test failed:", err.message);
                        resolve(false);
                    } else {
                        console.log("✅ Database query test successful");
                        db.close();
                        resolve(true);
                    }
                });
            }
        });
    });
}

// Check database schema
function checkDatabaseSchema() {
    return new Promise((resolve) => {
        console.log("\n3. Checking database schema...");
        
        const db = new sqlite3.Database(dbPath);
        
        db.all("SELECT name FROM sqlite_master WHERE type='table'", [], (err, tables) => {
            if (err) {
                console.log("❌ Error checking schema:", err.message);
                db.close();
                resolve(false);
                return;
            }
            
            const expectedTables = ['grades', 'teachers', 'learners', 'meritTypes', 'merits'];
            const foundTables = tables.map(t => t.name);
            
            console.log("Found tables:", foundTables.join(", "));
            
            let schemaOK = true;
            for (const table of expectedTables) {
                if (foundTables.includes(table)) {
                    console.log(`✅ Table ${table} exists`);
                } else {
                    console.log(`❌ Table ${table} missing`);
                    schemaOK = false;
                }
            }
            
            db.close();
            resolve(schemaOK);
        });
    });
}

// Check table data
function checkTableData() {
    return new Promise((resolve) => {
        console.log("\n4. Checking table data...");
        
        const db = new sqlite3.Database(dbPath);
        const tables = ['grades', 'teachers', 'learners', 'meritTypes', 'merits'];
        let completed = 0;
        let hasData = false;
        
        tables.forEach(table => {
            db.get(`SELECT COUNT(*) as count FROM ${table}`, [], (err, row) => {
                completed++;
                
                if (err) {
                    console.log(`❌ Error checking ${table}:`, err.message);
                } else {
                    const count = row.count;
                    if (count > 0) {
                        console.log(`✅ Table ${table}: ${count} records`);
                        hasData = true;
                    } else {
                        console.log(`⚠️ Table ${table}: empty`);
                    }
                }
                
                if (completed === tables.length) {
                    db.close();
                    
                    if (!hasData) {
                        console.log("\n⚠️ No data found in any tables!");
                        console.log("   This means the import might have failed or not run.");
                        console.log("   Try running: npm run import");
                    }
                    
                    resolve(hasData);
                }
            });
        });
    });
}

// Test sample queries
function testSampleQueries() {
    return new Promise((resolve) => {
        console.log("\n5. Testing sample queries...");
        
        const db = new sqlite3.Database(dbPath);
        
        // Test the main learners query that the frontend uses
        const learnerQuery = `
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
                COALESCE(SUM(m.points), 0) as points
            FROM learners l
            LEFT JOIN grades g ON l.gradeID = g.id
            LEFT JOIN teachers t ON l.teacherID = t.id
            LEFT JOIN merits m ON l.id = m.learnerID
            GROUP BY l.id, l.firstName, l.lastName, l.gradeID, g.name, l.classNR, l.teacherID, t.firstName, t.lastName
            ORDER BY l.lastName, l.firstName
            LIMIT 5
        `;
        
        db.all(learnerQuery, [], (err, rows) => {
            if (err) {
                console.log("❌ Learners query failed:", err.message);
                db.close();
                resolve(false);
                return;
            }
            
            console.log(`✅ Learners query successful: ${rows.length} rows`);
            if (rows.length > 0) {
                console.log("Sample data:", rows[0]);
            }
            
            // Test stats query
            const statsQueries = [
                "SELECT COUNT(*) as count FROM learners",
                "SELECT COUNT(*) as count FROM teachers",
                "SELECT COUNT(*) as count FROM merits",
                "SELECT COALESCE(SUM(points), 0) as total FROM merits"
            ];
            
            let statsCompleted = 0;
            let statsSuccess = true;
            
            statsQueries.forEach((query, index) => {
                db.get(query, [], (err, row) => {
                    statsCompleted++;
                    
                    if (err) {
                        console.log(`❌ Stats query ${index + 1} failed:`, err.message);
                        statsSuccess = false;
                    } else {
                        console.log(`✅ Stats query ${index + 1} successful:`, row);
                    }
                    
                    if (statsCompleted === statsQueries.length) {
                        db.close();
                        resolve(statsSuccess);
                    }
                });
            });
        });
    });
}

// Check server dependencies
function checkDependencies() {
    console.log("\n6. Checking Node.js dependencies...");
    
    const requiredModules = ['express', 'cors', 'body-parser', 'sqlite3', 'xlsx'];
    let allFound = true;
    
    for (const module of requiredModules) {
        try {
            require.resolve(module);
            console.log(`✅ ${module} is installed`);
        } catch (err) {
            console.log(`❌ ${module} is missing`);
            allFound = false;
        }
    }
    
    if (!allFound) {
        console.log("\n⚠️ Missing dependencies detected!");
        console.log("   Please run: npm install");
    }
    
    return allFound;
}

// Check port availability
function checkPortAvailability(port = 6000) {
    return new Promise((resolve) => {
        console.log(`\n7. Checking if port ${port} is available...`);
        
        const net = require('net');
        const server = net.createServer();
        
        server.listen(port, () => {
            server.once('close', () => {
                console.log(`✅ Port ${port} is available`);
                resolve(true);
            });
            server.close();
        });
        
        server.on('error', (err) => {
            if (err.code === 'EADDRINUSE') {
                console.log(`❌ Port ${port} is already in use`);
                console.log("   Another server might be running.");
                console.log("   Try stopping other servers or use a different port.");
            } else {
                console.log(`❌ Port check failed:`, err.message);
            }
            resolve(false);
        });
    });
}

// Main diagnostic function
async function runDiagnostic() {
    try {
        console.log("Starting comprehensive diagnostic...\n");
        
        // Run all checks
        const fileExists = checkDatabaseFile();
        if (!fileExists) return;
        
        const connectionOK = await testDatabaseConnection();
        if (!connectionOK) return;
        
        const schemaOK = await checkDatabaseSchema();
        const hasData = await checkTableData();
        const queriesOK = await testSampleQueries();
        const depsOK = checkDependencies();
        const portOK = await checkPortAvailability();
        
        // Final summary
        console.log("\n📊 DIAGNOSTIC SUMMARY");
        console.log("=====================");
        console.log(`Database file: ${fileExists ? '✅' : '❌'}`);
        console.log(`Database connection: ${connectionOK ? '✅' : '❌'}`);
        console.log(`Database schema: ${schemaOK ? '✅' : '❌'}`);
        console.log(`Has data: ${hasData ? '✅' : '⚠️'}`);
        console.log(`Sample queries: ${queriesOK ? '✅' : '❌'}`);
        console.log(`Dependencies: ${depsOK ? '✅' : '❌'}`);
        console.log(`Port available: ${portOK ? '✅' : '❌'}`);
        
        console.log("\n🔧 RECOMMENDATIONS");
        console.log("==================");
        
        if (!schemaOK) {
            console.log("❌ Database schema is incomplete or missing");
            console.log("   → Run: npm run init");
        }
        
        if (!hasData) {
            console.log("⚠️ No data found in database");
            console.log("   → Run: npm run import");
            console.log("   → Or use the 'Load Sample Data' button in the dashboard");
        }
        
        if (!depsOK) {
            console.log("❌ Missing Node.js dependencies");
            console.log("   → Run: npm install");
        }
        
        if (!portOK) {
            console.log("❌ Port 6000 is not available");
            console.log("   → Stop other servers or change the PORT in server.js");
        }
        
        if (fileExists && connectionOK && schemaOK && depsOK && portOK) {
            console.log("✅ System appears to be properly configured!");
            if (hasData) {
                console.log("   → Ready to start server: npm start");
            } else {
                console.log("   → Import data first: npm run import");
                console.log("   → Then start server: npm start");
            }
        }
        
    } catch (error) {
        console.log("💥 Diagnostic failed:", error.message);
        console.log(error.stack);
    }
}

// Run the diagnostic
runDiagnostic();