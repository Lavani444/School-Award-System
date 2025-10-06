const chokidar = require("chokidar");
const { exec } = require("child_process");
const path = require("path");
const fs = require("fs");

// Updated paths for your specific project structure
// Excel file will be in: C:\Users\User\Desktop\silvies club\data\silvies_data.xlsx
const excelPath = path.join(__dirname, "..", "data", "silvies_data.xlsx");
// Import script is in: C:\Users\User\Desktop\silvies club\server\importData.js
const importScript = path.join(__dirname, "importData.js");

console.log("📁 Project structure:");
console.log(`   Root: C:\\Users\\User\\Desktop\\silvies club\\`);
console.log(`   Server: ${__dirname}`);
console.log(`   Expected Excel: ${excelPath}`);
console.log(`   Import script: ${importScript}`);
console.log("");

// Check if files exist
if (!fs.existsSync(excelPath)) {
  console.log(`⚠️  Excel file not found at: ${excelPath}`);
  console.log("Please ensure 'silvies_data.xlsx' exists in the data folder:");
  console.log("   C:\\Users\\User\\Desktop\\silvies club\\data\\silvies_data.xlsx");
  console.log("Watching will start once the file is created...");
}

if (!fs.existsSync(importScript)) {
  console.error(`❌ Import script not found at: ${importScript}`);
  console.log("Please ensure 'importData.js' exists in your server folder:");
  console.log("   C:\\Users\\User\\Desktop\\silvies club\\server\\importData.js");
  process.exit(1);
}

console.log(`👁️  Watching Excel file: ${excelPath}`);
console.log(`🔄 Will execute: node ${importScript}`);
console.log("📝 Make changes to your Excel file to trigger auto-import...\n");

// Debounce mechanism to prevent multiple rapid imports
let isImporting = false;
let importTimeout;

const performImport = () => {
  if (isImporting) {
    console.log("⏳ Import already in progress, skipping...");
    return;
  }

  isImporting = true;
  console.log(`\n🔄 Excel file changed at ${new Date().toLocaleTimeString()}`);
  console.log("🚀 Starting auto-import...");

  const startTime = Date.now();
  
  exec(`node "${importScript}"`, { cwd: __dirname }, (err, stdout, stderr) => {
    const duration = Date.now() - startTime;
    
    if (err) {
      console.error("❌ Auto-import failed:");
      console.error(stderr);
      console.error("Error details:", err.message);
    } else {
      console.log("✅ Auto-import completed successfully!");
      console.log(`⏱️  Duration: ${duration}ms`);
      if (stdout.trim()) {
        console.log("📄 Import output:");
        console.log(stdout);
      }
    }
    
    console.log("👁️  Continuing to watch for changes...\n");
    isImporting = false;
  });
};

// Watch the Excel file
const watcher = chokidar.watch(excelPath, {
  ignored: /^\./, // ignore dotfiles
  persistent: true,
  ignoreInitial: true, // don't trigger on initial add
  awaitWriteFinish: {
    stabilityThreshold: 2000, // wait for file to stabilize
    pollInterval: 100
  }
});

watcher
  .on('change', () => {
    // Clear any existing timeout
    if (importTimeout) {
      clearTimeout(importTimeout);
    }
    
    // Debounce: wait 1 second before importing
    importTimeout = setTimeout(performImport, 1000);
  })
  .on('error', error => {
    console.error('❌ File watcher error:', error);
  })
  .on('ready', () => {
    if (fs.existsSync(excelPath)) {
      console.log('✅ File watcher ready and monitoring changes');
    } else {
      console.log('⏳ File watcher ready - waiting for Excel file to be created');
    }
  });

// Watch for the Excel file to be created if it doesn't exist
if (!fs.existsSync(excelPath)) {
  const dataDir = path.join(__dirname, "..", "data");
  
  // Create data directory if it doesn't exist
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
    console.log("📁 Created data directory:", dataDir);
  }
  
  const dirWatcher = chokidar.watch(dataDir, {
    ignoreInitial: true
  });
  
  dirWatcher.on('add', (filePath) => {
    if (path.basename(filePath) === 'silvies_data.xlsx') {
      console.log('🔄 Excel file detected! Starting to monitor...');
      dirWatcher.close();
    }
  });
}

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Stopping file watcher...');
  watcher.close();
  if (importTimeout) {
    clearTimeout(importTimeout);
  }
  console.log('👋 File watcher stopped');
  process.exit(0);
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('💥 Uncaught Exception:', err);
  watcher.close();
  process.exit(1);
});

console.log('🎯 Excel file watcher is running...');
console.log('📍 Watching: C:\\Users\\User\\Desktop\\silvies club\\data\\silvies_data.xlsx');
console.log('Press Ctrl+C to stop watching');