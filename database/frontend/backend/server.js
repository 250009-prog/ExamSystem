const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');

const app = express();
const ADMIN_PASS = "admin123";

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..')));

function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

// Savollarni aralashtirilgan holda olish
app.get('/api/questions', (req, res) => {
    const category = req.query.category;
    const raw = req.query.raw === '1';
    const practice = req.query.practice === '1';
    let sql = "SELECT * FROM questions";
    let params = [];
    if (category && category !== 'ALL') {
        sql += " WHERE category = ?";
        params.push(category);
    }
    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        if (raw) return res.json(rows);

        const randomized = shuffleArray(rows).map(q => {
            const opts = shuffleArray([
                { key: 'A', text: q.option_a },
                { key: 'B', text: q.option_b },
                { key: 'C', text: q.option_c },
                { key: 'D', text: q.option_d }
            ]);
            return {
                id: q.id,
                category: q.category,
                question: q.question,
                options: opts,
                correct_option: practice ? q.correct_option : undefined
            };
        });
        res.json(randomized);
    });
});

// 50/50 Yordamchi API: 2 ta noto'g'ri variantni qaytaradi
app.get('/api/lifeline/5050/:id', (req, res) => {
    db.get("SELECT correct_option FROM questions WHERE id = ?", [req.params.id], (err, row) => {
        if (err || !row) return res.status(404).json({ error: "Savol topilmadi" });
        const wrong = shuffleArray(['A', 'B', 'C', 'D'].filter(k => k !== row.correct_option)).slice(0, 2);
        res.json({ hide: wrong });
    });
});

// Savolga e'tiroz bildirish (Report)
app.post('/api/report', (req, res) => {
    const { question_id, question_text, student_name, reason } = req.body;
    db.run(
        "INSERT INTO reports (question_id, question_text, student_name, reason) VALUES (?, ?, ?, ?)",
        [question_id, question_text, student_name || "Talaba", reason || "Savol yoki javobda noaniqlik bor"],
        (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ message: "E'tirozingiz Admin panelga yuborildi!" });
        }
    );
});

app.get('/api/reports', (req, res) => {
    db.all("SELECT * FROM reports ORDER BY id DESC LIMIT 20", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Sertifikatni ID bo'yicha tekshirish
app.get('/api/verify/:certId', (req, res) => {
    const code = req.params.certId.trim().toUpperCase();
    db.get("SELECT * FROM results WHERE cert_id = ?", [code], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ valid: false, message: "Bunday ID raqamli sertifikat topilmadi!" });
        res.json({ valid: true, data: row });
    });
});

// Admin: Savol qo'shish va Bulk Import
app.post('/api/questions', (req, res) => {
    const { password, category, question, option_a, option_b, option_c, option_d, correct_option } = req.body;
    if (password !== ADMIN_PASS) return res.status(403).json({ error: "Admin paroli noto'g'ri!" });
    db.run(
        "INSERT INTO questions (category, question, option_a, option_b, option_c, option_d, correct_option) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [category, question, option_a, option_b, option_c, option_d, correct_option.toUpperCase()],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID, message: "Savol bazaga qo'shildi!" });
        }
    );
});

app.post('/api/questions/bulk', (req, res) => {
    const { password, items } = req.body;
    if (password !== ADMIN_PASS) return res.status(403).json({ error: "Admin paroli noto'g'ri!" });
    const stmt = db.prepare("INSERT INTO questions (category, question, option_a, option_b, option_c, option_d, correct_option) VALUES (?, ?, ?, ?, ?, ?, ?)");
    let added = 0;
    (items || []).forEach(q => {
        if (q.question && q.option_a && q.option_b && q.option_c && q.option_d && q.correct_option) {
            stmt.run([q.category || "Dasturlash", q.question, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_option.toUpperCase()]);
            added++;
        }
    });
    stmt.finalize();
    res.json({ message: `${added} ta savol yuklandi!` });
});

app.delete('/api/questions/:id', (req, res) => {
    if (req.headers['x-admin-pass'] !== ADMIN_PASS) return res.status(403).json({ error: "Ruxsat yo'q!" });
    db.run("DELETE FROM questions WHERE id = ?", [req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "O'chirildi" });
    });
});

// Testni yakunlash va saqlash
app.post('/api/submit', (req, res) => {
    const { student_name, group_name, category, mode, answers, cheat_warnings, proctored } = req.body;
    let sql = "SELECT * FROM questions";
    let params = [];
    if (category && category !== 'ALL') {
        sql += " WHERE category = ?";
        params.push(category);
    }

    db.all(sql, params, (err, questions) => {
        if (err) return res.status(500).json({ error: err.message });

        let score = 0;
        const review = questions.map(q => {
            const userAns = answers[q.id] || null;
            const isCorrect = userAns === q.correct_option;
            if (isCorrect) score++;
            return {
                id: q.id,
                question: q.question,
                correct_text: q['option_' + q.correct_option.toLowerCase()],
                user_text: userAns ? q['option_' + userAns.toLowerCase()] : "Belgilanmagan",
                is_correct: isCorrect
            };
        });

        const total = questions.length;
        const pct = total ? Math.round((score / total) * 100) : 0;
        const certId = pct >= 70 ? `CERT-2026-${Math.floor(1000 + Math.random() * 9000)}` : null;

        db.run(
            "INSERT INTO results (student_name, group_name, category, mode, score, total, cheat_warnings, proctored, cert_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [student_name, group_name || "250-09", category || "ALL", mode || "Standart", score, total, cheat_warnings || 0, proctored ? 1 : 0, certId],
            (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ student_name, group_name, category, mode, score, total, cert_id: certId, proctored, review });
            }
        );
    });
});

app.get('/api/results', (req, res) => {
    db.all("SELECT * FROM results ORDER BY score DESC, id DESC LIMIT 50", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/export', (req, res) => {
    db.all("SELECT id, student_name, group_name, category, mode, score, total, cheat_warnings, proctored, cert_id, created_at FROM results ORDER BY id DESC", [], (err, rows) => {
        if (err) return res.status(500).send(err.message);
        let csv = "\uFEFFID,Talaba,Guruh,Fan,Rejim,Ball,Jami,Qoidabuzarlik,KameraNazorati,SertifikatID,Sana\n";
        rows.forEach(r => {
            csv += `${r.id},"${r.student_name}","${r.group_name}","${r.category}","${r.mode || 'Standart'}",${r.score},${r.total},${r.cheat_warnings},${r.proctored ? 'Ha' : 'Yoq'},"${r.cert_id || '-'}","${r.created_at}"\n`;
        });
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="imtihon_natijalari.csv"');
        res.send(csv);
    });
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`ExamSystem Next-Gen ishga tushdi: http://127.0.0.1:${PORT}`);
});
