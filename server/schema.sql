-- Updated Database Schema for Simplified Merit System
-- Save as: data/schema.sql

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

-- Create merit codes table (replaces meritTypes)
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