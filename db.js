const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'exam.sqlite');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_text TEXT NOT NULL,
        option_a TEXT NOT NULL,
        option_b TEXT NOT NULL,
        option_c TEXT NOT NULL,
        correct_option TEXT NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_name TEXT NOT NULL,
        score INTEGER NOT NULL,
        total INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.get("SELECT COUNT(*) AS count FROM questions", (err, row) => {
        if (row.count === 0) {
            const stmt = db.prepare("INSERT INTO questions (question_text, option_a, option_b, option_c, correct_option) VALUES (?, ?, ?, ?, ?)");
            stmt.run("JavaScript-da o'zgaruvchi e'lon qilish uchun qaysi kalit so'z ishlatiladi?", "var / let / const", "int / string", "define", "option_a");
            stmt.run("HTML nima uchun ishlatiladi?", "Ma'lumotlar bazasini boshqarish", "Veb-sahifa strukturasini yaratish", "Server yaratish", "option_b");
            stmt.finalize();
            console.log("Namuna savollar bazaga qo'shildi.");
        }
    });
});

module.exports = db;