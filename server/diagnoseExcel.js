// server/diagnoseExcel.js - Excel file diagnostic tool
const xlsx = require("xlsx");
const fs = require("fs");
const path = require("path");

const excelFile = path.join(__dirname, "..", "data", "silvies_data.xlsx");

console.log("🔍 Excel File Diagnostic Tool");
console.log("============================");

// Check if Excel file exists
if (!fs.existsSync(excelFile)) {
  console.error(`❌ Excel file not found at: ${excelFile}`);
  console.log("📋 Please ensure your silvies_data.xlsx file is in the data/ folder");
  process.exit(1);
}

console.log(`✅ Excel file found at: ${excelFile}`);

try {
  // Load workbook
  const workbook = xlsx.readFile(excelFile);
  const sheetNames = Object.keys(workbook.Sheets);
  
  console.log(`📊 Total sheets: ${sheetNames.length}`);
  console.log(`📋 Sheet names: ${sheetNames.join(', ')}`);
  console.log();

  // Analyze each sheet
  sheetNames.forEach((sheetName, index) => {
    console.log(`📄 Sheet ${index + 1}: "${sheetName}"`);
    console.log("─".repeat(50));
    
    const sheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(sheet);
    
    console.log(`📊 Rows: ${data.length}`);
    
    if (data.length > 0) {
      const headers = Object.keys(data[0]);
      console.log(`🏷️  Headers (${headers.length}): ${headers.join(', ')}`);
      console.log(`📋 Sample row:`, JSON.stringify(data[0], null, 2));
    } else {
      console.log("⚠️  No data found in this sheet");
    }
    console.log();
  });

  // Check for expected sheets and headers
  console.log("🔍 Checking Expected Structure:");
  console.log("─".repeat(50));
  
  const expectedSheets = {
    'Grades': ['GradeName', 'Grade Name'],
    'Teachers': ['FirstName', 'LastName'],
    'Classes': ['ClassNr', 'ClassNR', 'TeacherID'],
    'Learners': ['FirstName', 'LastName', 'GradeID', 'ClassNR', 'TeacherID'],
    'MeritTypes': ['Type', 'Points'],
    'Merits': ['LearnerID', 'Type', 'Term', 'GivenByID', 'Points']
  };

  Object.entries(expectedSheets).forEach(([sheetName, expectedHeaders]) => {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) {
      console.log(`❌ Missing sheet: ${sheetName}`);
      return;
    }

    const data = xlsx.utils.sheet_to_json(sheet);
    if (data.length === 0) {
      console.log(`⚠️  Sheet "${sheetName}" is empty`);
      return;
    }

    const actualHeaders = Object.keys(data[0]);
    const missingHeaders = expectedHeaders.filter(h => !actualHeaders.includes(h));
    const extraHeaders = actualHeaders.filter(h => !expectedHeaders.includes(h));

    console.log(`✅ Sheet "${sheetName}" found with ${data.length} rows`);
    console.log(`   Headers: ${actualHeaders.join(', ')}`);
    
    if (missingHeaders.length > 0) {
      console.log(`   ⚠️  Missing expected headers: ${missingHeaders.join(', ')}`);
    }
    
    if (extraHeaders.length > 0) {
      console.log(`   ℹ️  Extra headers: ${extraHeaders.join(', ')}`);
    }
  });

} catch (err) {
  console.error("❌ Error reading Excel file:", err.message);
  process.exit(1);
}

console.log();
console.log("🚀 Next Steps:");
console.log("1. Check if your sheet names match exactly (case sensitive)");
console.log("2. Ensure headers match the expected format");
console.log("3. Run: node server/diagnoseExcel.js to see this diagnostic");
console.log("4. Then run: npm run import to import the data");