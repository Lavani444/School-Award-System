// server/importData.js - Complete Updated Import Script for Simplified Merit System
const sqlite3 = require("sqlite3").verbose();
const xlsx = require("xlsx");
const fs = require("fs");
const path = require("path");

// Paths
const excelFile = path.join(__dirname, "..", "data", "silvies_data.xlsx");
const dbPath = path.join(__dirname, "..", "data", "silviesclub.db");

console.log("Starting Silvies Club Data Import (Simplified Merit System)");
console.log("===========================================================");
console.log("Excel file path:", excelFile);
console.log("Database path:", dbPath);

// Enhanced file existence checking
function checkFileExists(filePath, description) {
  if (!fs.existsSync(filePath)) {
    console.error(`${description} not found: ${filePath}`);
    return false;
  }
  console.log(`${description} found: ${filePath}`);
  return true;
}

// Check required files
if (!checkFileExists(excelFile, "Excel file")) {
  console.log("Please ensure silvies_data.xlsx is in the data/ folder");
  process.exit(1);
}

if (!checkFileExists(dbPath, "Database file")) {
  console.error("Database not found! Run: npm run init");
  process.exit(1);
}

// Database connection
let db;

function connectToDatabase() {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        console.error("Database connection failed:", err.message);
        reject(err);
      } else {
        console.log("Connected to database successfully");
        resolve(db);
      }
    });
  });
}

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

// Enhanced Excel workbook loading
function loadExcelWorkbook() {
  console.log("Loading Excel workbook...");
  
  try {
    const workbook = xlsx.readFile(excelFile);
    console.log("Excel file loaded successfully");
    
    const sheetNames = Object.keys(workbook.Sheets);
    console.log("Available sheets:", sheetNames.join(", "));
    
    if (sheetNames.length === 0) {
      throw new Error("No sheets found in Excel file");
    }
    
    return workbook;
  } catch (err) {
    console.error("Failed to read Excel file:", err.message);
    throw err;
  }
}

// Enhanced sheet reading with better error handling
function readSheet(workbook, sheetName) {
  console.log(`Reading sheet: ${sheetName}`);
  
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    console.warn(`Sheet '${sheetName}' not found`);
    return { data: [], headers: [] };
  }
  
  try {
    const data = xlsx.utils.sheet_to_json(sheet, { 
      raw: false,           // Don't parse dates/numbers strictly
      defval: '',           // Default value for empty cells
      blankrows: false      // Skip blank rows
    });
    
    console.log(`Sheet '${sheetName}': ${data.length} rows processed`);
    
    if (data.length > 0) {
      const headers = Object.keys(data[0]);
      console.log(`Headers found: ${headers.join(", ")}`);
      
      // Clean up the data
      const cleanData = data.map(row => {
        const cleanRow = {};
        Object.keys(row).forEach(key => {
          // Clean up header names and values
          const cleanKey = key.trim();
          const value = row[key];
          cleanRow[cleanKey] = typeof value === 'string' ? value.trim() : value;
        });
        return cleanRow;
      }).filter(row => {
        // Filter out completely empty rows
        return Object.values(row).some(value => value !== '' && value != null);
      });
      
      console.log(`Sample row:`, JSON.stringify(cleanData[0], null, 2));
      return { data: cleanData, headers };
    } else {
      console.log(`Sheet '${sheetName}' is empty`);
      return { data: [], headers: [] };
    }
  } catch (err) {
    console.error(`Error reading sheet '${sheetName}':`, err.message);
    return { data: [], headers: [] };
  }
}

// Clear existing data with better error handling
async function clearExistingData() {
  console.log("Clearing existing data...");
  
  // Only clear the tables that should be refreshed from Excel
  const tables = ["current_merits", "learners", "teachers"];
  
  try {
    await dbQuery("BEGIN TRANSACTION");
    
    for (const table of tables) {
      try {
        const result = await dbQuery(`DELETE FROM ${table}`);
        console.log(`Cleared table: ${table} (${result.changes} rows)`);
      } catch (err) {
        console.warn(`Warning clearing table ${table}:`, err.message);
      }
    }
    
    await dbQuery("COMMIT");
    console.log("Existing data cleared successfully");
  } catch (err) {
    await dbQuery("ROLLBACK");
    console.error("Error clearing data:", err.message);
    throw err;
  }
}

// Import teachers with enhanced parsing for your specific format
async function importTeachers(data) {
  if (!data || data.length === 0) {
    console.log("No teachers data to import");
    return { imported: 0, errors: 0 };
  }

  console.log("Importing Teachers...");

  let imported = 0;
  let errors = 0;

  for (const [index, row] of data.entries()) {
    try {
      // Handle your specific format: TeacherID, FirstName (title), LastName (actual name)
      const teacherID = row.TeacherID || row.teacherID || row.ID || row.id || (index + 1);
      const title = row.FirstName || row.firstName || row.Title || row.title || '';
      const actualName = row.LastName || row.lastName || row['Last Name'] || row.name || '';
      
      // Skip empty rows
      if (!actualName || actualName.toString().trim() === '') {
        console.warn(`Row ${index + 1}: Missing teacher name, skipping`);
        continue;
      }

      // For your format, use title as firstName and actual name as lastName
      const firstName = title.toString().trim() || 'Teacher';
      const lastName = actualName.toString().trim();

      console.log(`Processing teacher: ID=${teacherID}, Title=${firstName}, Name=${lastName}`);

      await dbQuery(
        "INSERT OR REPLACE INTO teachers (id, firstName, lastName) VALUES (?, ?, ?)",
        [parseInt(teacherID), firstName, lastName]
      );

      imported++;
      console.log(`Imported teacher: ${firstName} ${lastName} (ID: ${teacherID})`);

    } catch (err) {
      errors++;
      console.error(`Error importing teacher row ${index + 1}:`, err.message);
      console.error(`Row data:`, JSON.stringify(row));
    }
  }

  console.log(`Teachers Summary - Imported: ${imported}, Errors: ${errors}`);
  return { imported, errors };
}

// Create fallback teachers if needed
async function createFallbackTeachers() {
  console.log("Creating fallback teachers...");
  
  const teachers = [
    { id: 1, firstName: "Ms", lastName: "Motsomi" },
    { id: 2, firstName: "Ms", lastName: "Du Toit" },
    { id: 3, firstName: "Mr", lastName: "Senne" },
    { id: 4, firstName: "Ms", lastName: "du Plessis" },
    { id: 5, firstName: "Ms", lastName: "Vd Berg" },
    { id: 6, firstName: "Mr", lastName: "Smith" },
    { id: 7, firstName: "Ms", lastName: "Johnson" }
  ];

  let teacherCount = 0;

  for (const teacher of teachers) {
    try {
      await dbQuery(
        "INSERT OR REPLACE INTO teachers (id, firstName, lastName) VALUES (?, ?, ?)",
        [teacher.id, teacher.firstName, teacher.lastName]
      );
      teacherCount++;
      console.log(`Created teacher: ${teacher.firstName} ${teacher.lastName}`);
    } catch (err) {
      console.error(`Error creating teacher ${teacher.firstName} ${teacher.lastName}:`, err.message);
    }
  }

  console.log(`Created ${teacherCount} fallback teachers`);
  return teacherCount;
}

// Import learners with enhanced parsing for new structure
async function importLearners(data) {
  if (!data || data.length === 0) {
    console.log("No learners data to import");
    return { imported: 0, errors: 0 };
  }

  console.log("Importing Learners...");

  // Get available grades and teachers
  const grades = await dbQuery("SELECT id, name FROM grades");
  const teachers = await dbQuery("SELECT id, firstName, lastName FROM teachers");

  console.log(`Available grades: ${grades.length}`);
  console.log(`Available teachers: ${teachers.length}`);

  if (teachers.length === 0) {
    console.log("No teachers found, creating fallback teachers...");
    await createFallbackTeachers();
    const newTeachers = await dbQuery("SELECT id, firstName, lastName FROM teachers");
    teachers.push(...newTeachers);
  }

  const gradeMap = {};
  grades.forEach(g => {
    gradeMap[g.name.toLowerCase()] = g.id;
    // Also map by number (e.g., "8" -> "Grade 8")
    const gradeNum = g.name.match(/\d+/);
    if (gradeNum) {
      gradeMap[gradeNum[0]] = g.id;
    }
  });

  console.log("Grade mappings:", Object.keys(gradeMap));

  let imported = 0;
  let errors = 0;

  for (const [index, row] of data.entries()) {
    try {
      // Map the Excel columns to our expected fields
      const learnerID = row.LearnerID || row.learnerID || row.ID || row.id;
      let firstName = row.FirstName || row.firstName || row.first_name || '';
      let lastName = row.LastName || row.lastName || row.last_name || '';
      
      // If we don't have separate first/last names, try to split a full name
      if (!firstName && !lastName) {
        const fullName = row.Name || row.name || row.FullName || row.fullName || '';
        if (fullName) {
          const nameParts = fullName.trim().split(/\s+/);
          firstName = nameParts[0] || 'Unknown';
          lastName = nameParts.slice(1).join(' ') || 'Student';
        }
      }
      
      if (!firstName || !lastName) {
        firstName = firstName || 'Unknown';
        lastName = lastName || 'Student';
      }
      
      // Parse grade - look for GradeID or extract from grade-like fields
      let gradeID = null;
      const gradeValue = row.GradeID || row.Grade || row.grade || row.Class || row.class;
      if (gradeValue) {
        const gradeStr = gradeValue.toString().toLowerCase();
        // Try direct number lookup first
        gradeID = gradeMap[gradeStr] || gradeMap[gradeStr.replace(/[^0-9]/g, '')] || null;
        
        // If still no match, try to extract number
        const gradeNum = gradeStr.match(/\d+/);
        if (!gradeID && gradeNum) {
          gradeID = gradeMap[gradeNum[0]] || null;
        }
      }
      
      // Default to first available grade if none found
      if (!gradeID && grades.length > 0) {
        gradeID = grades[0].id;
      }

      // Parse class information
      const classNR = row.ClassNR || row.Class || row.class || null;

      // Parse teacher - look for TeacherID or assign random
      let teacherID = null;
      const teacherValue = row.TeacherID || row.Teacher || row.teacher;
      if (teacherValue && teachers.length > 0) {
        const teacherNum = parseInt(teacherValue);
        if (!isNaN(teacherNum)) {
          const teacher = teachers.find(t => t.id === teacherNum);
          teacherID = teacher ? teacher.id : null;
        }
      }
      
      // Assign random teacher if none specified
      if (!teacherID && teachers.length > 0) {
        teacherID = teachers[Math.floor(Math.random() * teachers.length)].id;
      }

      // Get existing merit totals if they exist in Excel (TotalMerits column)
      const totalMerits = parseInt(row.TotalMerits || row.totalMerits || 0);
      const currentClub = row.CurrentClub || row.currentClub || calculateClub(totalMerits);

      await dbQuery(
        `INSERT INTO learners (
          ${learnerID ? 'id,' : ''} firstName, lastName, gradeID, classNR, teacherID, TotalMerits, CurrentClub
        ) VALUES (${learnerID ? '?,' : ''} ?, ?, ?, ?, ?, ?, ?)`,
        learnerID ? 
          [learnerID, firstName.trim(), lastName.trim(), gradeID, classNR, teacherID, totalMerits, currentClub] :
          [firstName.trim(), lastName.trim(), gradeID, classNR, teacherID, totalMerits, currentClub]
      );

      imported++;
      console.log(`Imported learner: ${firstName} ${lastName} (ID: ${learnerID || 'auto'}, Grade: ${gradeID || 'N/A'}, Class: ${classNR || 'N/A'}, Merits: ${totalMerits})`);

    } catch (err) {
      errors++;
      console.error(`Error importing learner row ${index + 1}:`, err.message);
      console.error(`Row data:`, JSON.stringify(row));
    }
  }

  console.log(`Learners Summary - Imported: ${imported}, Errors: ${errors}`);
  return { imported, errors };
}

// Calculate club based on total merits
function calculateClub(totalMerits) {
  if (totalMerits >= 225) return 'White Club - Excellence';
  if (totalMerits >= 125) return 'Red Club - Integrity';
  if (totalMerits >= 50) return 'Blue Club - Perseverance';
  return 'No Club';
}

// Find sheet by possible names
function findSheet(workbook, possibleNames) {
  const sheetNames = Object.keys(workbook.Sheets);
  
  for (const possibleName of possibleNames) {
    const foundSheet = sheetNames.find(name => 
      name.toLowerCase().includes(possibleName.toLowerCase())
    );
    if (foundSheet) {
      return { name: foundSheet, data: readSheet(workbook, foundSheet) };
    }
  }
  
  return null;
}

// Main import function
async function runImport() {
  try {
    console.log("\nStarting comprehensive import process...\n");

    // Connect to database
    await connectToDatabase();

    // Load Excel workbook
    const workbook = loadExcelWorkbook();

    // Clear existing data
    await clearExistingData();

    // Import teachers first
    console.log("\n=== IMPORTING TEACHERS ===");
    const teachersSheet = findSheet(workbook, ['teachers', 'teacher', 'staff']);
    
    if (teachersSheet && teachersSheet.data.data.length > 0) {
      console.log(`Found teachers data in sheet: ${teachersSheet.name}`);
      await importTeachers(teachersSheet.data.data);
    } else {
      console.log("No teachers sheet found, creating fallback teachers...");
      await createFallbackTeachers();
    }

    // Import learners
    console.log("\n=== IMPORTING LEARNERS ===");
    const learnersSheet = findSheet(workbook, ['learners', 'students', 'silvies_data', 'data', 'pupils']);
    
    if (learnersSheet && learnersSheet.data.data.length > 0) {
      console.log(`Found learners data in sheet: ${learnersSheet.name}`);
      await importLearners(learnersSheet.data.data);
    } else {
      // Try the first sheet as learners data
      const sheetNames = Object.keys(workbook.Sheets);
      if (sheetNames.length > 0) {
        console.log(`Using first sheet as learners data: ${sheetNames[0]}`);
        const firstSheet = readSheet(workbook, sheetNames[0]);
        await importLearners(firstSheet.data);
      } else {
        console.log("No learner data found in any sheet");
      }
    }

    // Show final statistics
    console.log("\n==============================");
    console.log("FINAL IMPORT STATISTICS");
    console.log("==============================");
    
    const tables = [
      { name: "Grades", sql: "SELECT COUNT(*) as count FROM grades" },
      { name: "Teachers", sql: "SELECT COUNT(*) as count FROM teachers" },
      { name: "Learners", sql: "SELECT COUNT(*) as count FROM learners" },
      { name: "Merit Codes", sql: "SELECT COUNT(*) as count FROM merit_codes" },
      { name: "Current Merits", sql: "SELECT COUNT(*) as count FROM current_merits" },
      { name: "Clubs", sql: "SELECT COUNT(*) as count FROM clubs" }
    ];

    for (const table of tables) {
      try {
        const result = await dbQuery(table.sql);
        console.log(`${table.name}: ${result[0].count} records`);
      } catch (err) {
        console.log(`${table.name}: Error - ${err.message}`);
      }
    }

    // Show imported teachers
    try {
      const teachers = await dbQuery("SELECT id, firstName, lastName FROM teachers ORDER BY id");
      if (teachers.length > 0) {
        console.log("\nImported Teachers:");
        teachers.forEach(teacher => {
          console.log(`  ${teacher.id}. ${teacher.firstName} ${teacher.lastName}`);
        });
      }
    } catch (err) {
      console.log("Could not display teacher list");
    }

    // Show sample learners
    try {
      const learners = await dbQuery("SELECT firstName, lastName, TotalMerits, CurrentClub FROM learners ORDER BY id LIMIT 5");
      if (learners.length > 0) {
        console.log("\nSample Learners:");
        learners.forEach(learner => {
          console.log(`  ${learner.firstName} ${learner.lastName} - ${learner.TotalMerits} merits (${learner.CurrentClub})`);
        });
      }
    } catch (err) {
      console.log("Could not display learner samples");
    }

    // Show club distribution
    try {
      const clubStats = await dbQuery(`
        SELECT 
          CurrentClub,
          COUNT(*) as count
        FROM learners 
        GROUP BY CurrentClub
        ORDER BY 
          CASE CurrentClub 
            WHEN 'No Club' THEN 1
            WHEN 'Blue Club - Perseverance' THEN 2
            WHEN 'Red Club - Integrity' THEN 3
            WHEN 'White Club - Excellence' THEN 4
            ELSE 5
          END
      `);

      if (clubStats.length > 0) {
        console.log("\nClub Distribution:");
        clubStats.forEach(club => {
          console.log(`  ${club.CurrentClub}: ${club.count} students`);
        });
      }
    } catch (err) {
      console.log("Could not generate club distribution statistics");
    }

    // Show merit codes available
    try {
      const meritCodesCount = await dbQuery("SELECT COUNT(*) as count FROM merit_codes");
      const categories = await dbQuery("SELECT DISTINCT Category FROM merit_codes ORDER BY Category");
      
      console.log(`\nMerit System Ready:`);
      console.log(`  ${meritCodesCount[0].count} merit codes available`);
      console.log(`  Categories: ${categories.map(c => c.Category).join(", ")}`);
      console.log(`  Each merit = 1 point`);
      console.log(`  Auto club assignment: 50+ Blue, 125+ Red, 225+ White`);
    } catch (err) {
      console.log("Could not verify merit system setup");
    }

    console.log("\n==============================");
    console.log("IMPORT COMPLETED SUCCESSFULLY!");
    console.log("==============================");
    console.log("You can now start the server with: npm start");
    console.log("\nKey Features Available:");
    console.log("  • Individual merit assignment");
    console.log("  • Group merit assignment by merit code");
    console.log("  • Merit code directory (101-405)");
    console.log("  • Automatic club calculation");
    console.log("  • Real-time leaderboards");
    
  } catch (error) {
    console.error("Import failed:", error.message);
    console.error("Stack trace:", error.stack);
  } finally {
    if (db) {
      db.close();
      console.log("\nDatabase connection closed");
    }
  }
}

// Handle process termination
process.on('SIGINT', () => {
  console.log('\nImport interrupted by user');
  if (db) {
    db.close();
  }
  process.exit(0);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  if (db) {
    db.close();
  }
  process.exit(1);
});

// Run the import
runImport();