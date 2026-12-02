const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('../1-database/db');

const app = express();
app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, '../3-frontend')));

app.get('/api/questions', (req, res) => {
    db.all("SELECT id, question_text, option_a, option_b, option_c FROM questions", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/questions', (req, res) => {
    const { question_text, option_a, option_b, option_c, correct_option } = req.body;
    const sql = "INSERT INTO questions (question_text, option_a, option_b, option_c, correct_option) VALUES (?, ?, ?, ?, ?)";
    db.run(sql, [question_text, option_a, option_b, option_c, correct_option], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Savol qo'shildi!", id: this.lastID });
    });
});

app.post('/api/submit', (req, res) => {
    const { student_name, answers } = req.body;

    db.all("SELECT id, correct_option FROM questions", [], (err, questions) => {
        if (err) return res.status(500).json({ error: err.message });

        let score = 0;
        questions.forEach(q => {
            if (answers[q.id] === q.correct_option) {
                score++;
            }
        });

        const total = questions.length;

        db.run("INSERT INTO results (student_name, score, total) VALUES (?, ?, ?)", [student_name, score, total], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ student_name, score, total });
        });
    });
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server ishga tushdi: http://localhost:${PORT}`);
});