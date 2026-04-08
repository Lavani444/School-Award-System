# Silvies Club — School Award System

> A digital merit management platform for schools — track, reward, and report on student achievements

[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=flat&logo=node.js)](https://nodejs.org/)
[![SQLite](https://img.shields.io/badge/Database-SQLite-003B57?style=flat&logo=sqlite)](https://sqlite.org/)
[![JavaScript](https://img.shields.io/badge/Language-JavaScript-F7DF1E?style=flat&logo=javascript)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat)](LICENSE)

---

## What it does

Silvies Club is a full-stack web platform that digitises how schools manage student merit points. Teachers assign achievements across academic performance, behaviour, and extracurricular participation. Students can log in to view their progress. Administrators get a full oversight dashboard with Excel export for institutional reporting.

---


## Features

- **Role-based access control** — three distinct user roles (Teacher, Student, Administrator) each with tailored views and permissions
- **Merit assignment** — teachers assign points across multiple achievement categories per student
- **Student progress view** — students see their own merit history and totals
- **Admin dashboard** — full oversight of all students, teachers, and merit activity
- **Excel report export** — administrators export merit data as `.xlsx` for institutional use
- **Data import & reset scripts** — `npm run import` and `npm run reset` for easy test data management

---

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Node.js, Express |
| Database | SQLite (via `sqlite3`) |
| Frontend | Vanilla JavaScript, HTML, CSS |
| Reporting | `xlsx` library |
| Dev tooling | Nodemon |

---

## Getting started

```bash
# Clone the repo
git clone https://github.com/Lavani444/School-Award-System.git
cd School-Award-System

# Install dependencies
npm install

# Set up the database
npm run init

# Load sample data
npm run import

# Start the server
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## NPM scripts

| Command | Description |
|---|---|
| `npm start` | Start the production server |
| `npm run dev` | Start with Nodemon (hot reload) |
| `npm run init` | Initialise the SQLite database |
| `npm run import` | Load test data |
| `npm run reset` | Wipe and reload all data |

---

## Project structure

```
School-Award-System/
├── server/
│   ├── server.js          # Express app entry point
│   ├── initDatabase.js    # DB schema setup
│   └── importData.js      # Seed data loader
├── public/                # Frontend (HTML, CSS, JS)
├── testData.js            # Sample data for development
└── package.json
```

---

## User roles

| Role | Permissions |
|---|---|
| Teacher | Assign merits, view own students |
| Student | View own merit history and totals |
| Administrator | Full oversight, manage users, export reports |

---

## Author

**Lavani Chauke** — [Portfolio](https://lavani.netlify.app/) · [LinkedIn](https://www.linkedin.com/in/lavani-chauke) · [GitHub](https://github.com/Lavani444)
