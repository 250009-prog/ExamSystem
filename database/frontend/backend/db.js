const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./exam.sqlite');

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category TEXT NOT NULL,
        question TEXT NOT NULL,
        option_a TEXT NOT NULL,
        option_b TEXT NOT NULL,
        option_c TEXT NOT NULL,
        option_d TEXT NOT NULL,
        correct_option TEXT NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_name TEXT NOT NULL,
        group_name TEXT NOT NULL,
        category TEXT NOT NULL,
        mode TEXT DEFAULT 'Standart',
        score INTEGER NOT NULL,
        total INTEGER NOT NULL,
        cheat_warnings INTEGER DEFAULT 0,
        proctored INTEGER DEFAULT 0,
        cert_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id INTEGER,
        question_text TEXT,
        student_name TEXT,
        reason TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Eski jadvalga yangi ustunlarni xavfsiz qo'shish (agar mavjud bo'lsa)
    db.run("ALTER TABLE results ADD COLUMN mode TEXT DEFAULT 'Standart'", () => {});
    db.run("ALTER TABLE results ADD COLUMN proctored INTEGER DEFAULT 0", () => {});
    db.run("ALTER TABLE results ADD COLUMN cert_id TEXT", () => {});

    db.get("SELECT COUNT(*) AS count FROM questions", (err, row) => {
        if (row && row.count === 0) {
            const stmt = db.prepare("INSERT INTO questions (category, question, option_a, option_b, option_c, option_d, correct_option) VALUES (?, ?, ?, ?, ?, ?, ?)");
            const questions = [
                ["Dasturlash", "Node.js qaysi dasturlash tilida ishlaydi?", "Python", "Java", "JavaScript", "C++", "C"],
                ["Dasturlash", "JavaScript-da o'zgarmas (konstanta) e'lon qilish uchun qaysi kalit so'z ishlatiladi?", "var", "let", "const", "static", "C"],
                ["Dasturlash", "Massiv (Array) oxiriga yangi element qo'shish metodi qaysi?", "pop()", "push()", "shift()", "slice()", "B"],
                ["Dasturlash", "Rekursiya nima?", "Funksiyaning o'z-o'zini chaqirishi", "Cheksiz sikl operatori", "Ma'lumotlar bazasi jadvali", "Xatolarni ushlash bloki", "A"],
                ["Dasturlash", "JSON formati nimani anglatadi?", "Java Standard Object Network", "JavaScript Object Notation", "Joined Server Online Node", "Java Syntax Oriented Name", "B"],
                ["SQL", "SQL da barcha ma'lumotlarni tanlab olish operatori qaysi?", "GET", "SELECT", "EXTRACT", "OPEN", "B"],
                ["SQL", "SQLite qanday turdagi ma'lumotlar bazasi hisoblanadi?", "Faylga asoslangan relyatsion MB", "Bulutli NoSQL MB", "Grafik MB", "Faqat operativ xotira MB", "A"],
                ["SQL", "Jadvalda har bir yozuvni unikal identifikatsiya qiluvchi ustun nima deyiladi?", "FOREIGN KEY", "INDEX", "PRIMARY KEY", "UNIQUE KEY", "C"],
                ["SQL", "SQL da jadvalga yangi qator qo'shish buyrug'i qaysi?", "ADD NEW", "UPDATE", "INSERT INTO", "CREATE ROW", "C"],
                ["SQL", "Jadvaldagi ma'lumotlarni saralash uchun qaysi operator ishlatiladi?", "GROUP BY", "ORDER BY", "SORT BY", "ALIGN BY", "B"],
                ["Web", "HTTP so'rovlarida serverga yangi ma'lumot yuborish uchun qaysi metod ishlatiladi?", "GET", "DELETE", "POST", "HEAD", "C"],
                ["Web", "HTML hujjatida brauzer tabida ko'rinadigan sarlavha qaysi tegda yoziladi?", "<header>", "<title>", "<h1>", "<meta>", "B"],
                ["Web", "CSS da Flexbox qaysi xossa bilan yoqiladi?", "float: center", "display: flex", "position: static", "align: flex", "B"],
                ["Web", "Express.js nima?", "Ma'lumotlar bazasi tizimi", "Node.js uchun veb-server freymvorki", "Frontend CSS kutubxonasi", "Brauzer kengaytmasi", "B"],
                ["Web", "REST API da ma'lumot almashish uchun eng ko'p qo'llaniladigan format qaysi?", "XML", "CSV", "JSON", "YAML", "C"]
            ];
            questions.forEach(q => stmt.run(q));
            stmt.finalize();
        }
    });
});

module.exports = db;
