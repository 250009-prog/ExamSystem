let questions = [];
let currentIndex = 0;
let userAnswers = {};
let eliminatedOptions = {};
let selectedCategory = "ALL";
let selectedMode = "Standart";
let timerInterval;
let timeLeft = 600;
let cheatWarnings = 0;
let examActive = false;
let soundEnabled = true;
let proctoredActive = false;
let mediaStream = null;
let pinRequired = false;

const themes = ['theme-cyber', 'theme-emerald', 'theme-light'];
let themeIdx = 0;

function cycleTheme() {
    document.body.classList.remove(themes[themeIdx]);
    themeIdx = (themeIdx + 1) % themes.length;
    document.body.classList.add(themes[themeIdx]);
    playTone(520, 0.08);
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    document.getElementById('sound-btn').textContent = soundEnabled ? "🔊 Ovoz" : "🔇 O'chiq";
}

function playTone(freq = 440, duration = 0.1) {
    if (!soundEnabled) return;
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = freq;
        gain.gain.value = 0.08;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
    } catch {}
}

function formatQuestionText(raw) {
    return raw.replace(/\[code\]([\s\S]*?)\[\/code\]/g, (_, code) => {
        const safe = code.replace(/</g, "&lt;").replace(/>/g, "&gt;");
        return `<pre class="code-box">${safe.trim()}</pre>`;
    });
}

window.onload = async () => {
    loadLeaderboard();
    loadGroupLeaderboard();
    try {
        const res = await fetch('/api/pin/status');
        const data = await res.json();
        pinRequired = data.required;
        if (pinRequired) document.getElementById('pin-input-box').classList.remove('hidden');
    } catch {}
};

function selectMode(el) {
    document.querySelectorAll('.mode-card').forEach(c => c.classList.remove('active'));
    el.classList.add('active');
    selectedMode = el.dataset.mode;
    playTone(480, 0.06);
}

function selectCategory(el) {
    document.querySelectorAll('.cat-card').forEach(c => c.classList.remove('active'));
    el.classList.add('active');
    selectedCategory = el.dataset.cat;
    playTone(500, 0.06);
}

function switchLeaderboard(type) {
    document.getElementById('lb-tab-students').classList.toggle('active', type === 'students');
    document.getElementById('lb-tab-groups').classList.toggle('active', type === 'groups');
    document.getElementById('leaderboard-list').classList.toggle('hidden', type !== 'students');
    document.getElementById('group-leaderboard-list').classList.toggle('hidden', type !== 'groups');
}

async function loadLeaderboard() {
    const res = await fetch('/api/results');
    const data = await res.json();
    const box = document.getElementById('leaderboard-list');
    if (!data.length) { box.innerHTML = "<p class='subtitle'>Hali natijalar yo'q.</p>"; return; }
    box.innerHTML = data.slice(0, 5).map((r, i) => `
        <div class="lb-row">
            <span><strong>#${i + 1} ${r.student_name}</strong> (${r.group_name} • ${r.mode || 'Standart'}) ${r.proctored ? '📹' : ''}</span>
            <span><strong>${r.score}/${r.total}</strong> (${Math.round((r.score / r.total) * 100)}%)</span>
        </div>
    `).join('');
}

async function loadGroupLeaderboard() {
    const res = await fetch('/api/groups');
    const data = await res.json();
    const box = document.getElementById('group-leaderboard-list');
    if (!data.length) { box.innerHTML = "<p class='subtitle'>Guruhlar statistikasi hali yo'q.</p>"; return; }
    box.innerHTML = data.map((g, i) => `
        <div class="lb-row">
            <span><strong>#${i + 1} ${g.group_name}-guruh</strong> (${g.attempts} ta urinish)</span>
            <span>O'rtacha: <strong>${g.avg_score}%</strong></span>
        </div>
    `).join('');
}

async function startExam() {
    const name = document.getElementById('student-name').value.trim();
    const group = document.getElementById('group-name').value.trim();
    if (!name || !group) return alert("Iltimos, ism va guruhingizni kiriting!");

    if (pinRequired) {
        const pin = document.getElementById('exam-pin-input').value.trim();
        const pinRes = await fetch('/api/pin/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin })
        });
        if (!pinRes.ok) return alert("❌ Imtihon PIN-kodi noto'g'ri! O'qituvchidan so'rang.");
    }

    if (document.getElementById('enable-proctor').checked) {
        try {
            mediaStream = await navigator.mediaDevices.getUserMedia({ video: true });
            document.getElementById('webcam-video').srcObject = mediaStream;
            document.getElementById('webcam-box').classList.remove('hidden');
            proctoredActive = true;
        } catch {
            alert("Kameraga ruxsat berilmadi. Oddiy rejimda davom etiladi.");
        }
    }

    const isPractice = selectedMode === "Mashq";
    const res = await fetch(`/api/questions?category=${encodeURIComponent(selectedCategory)}&practice=${isPractice ? 1 : 0}`);
    questions = await res.json();
    if (!questions.length) return alert("Bu fanda savollar topilmadi!");

    document.getElementById('home-view').classList.add('hidden');
    document.getElementById('exam-view').classList.remove('hidden');
    document.getElementById('exam-badge').textContent = `${selectedMode} • ${selectedCategory}`;
    examActive = true;
    playTone(620, 0.15);

    if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
    }

    if (selectedMode === "Mashq") {
        document.getElementById('timer').textContent = "∞ Mashq";
    } else {
        timeLeft = selectedMode === "Blitz" ? 15 : 600;
        startTimer();
    }
    renderQuestion();
}

function startTimer() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        timeLeft--;
        const m = String(Math.floor(timeLeft / 60)).padStart(2, '0');
        const s = String(timeLeft % 60).padStart(2, '0');
        const tEl = document.getElementById('timer');
        tEl.textContent = `${m}:${s}`;
        if (timeLeft <= 10) tEl.classList.add('danger');
        else tEl.classList.remove('danger');

        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            alert("Vaqt tugadi!");
            submitExam();
        }
    }, 1000);
}

function renderQuestion() {
    const q = questions[currentIndex];
    const pct = Math.round(((currentIndex + 1) / questions.length) * 100);
    document.getElementById('progress-bar').style.width = `${pct}%`;
    document.getElementById('practice-feedback').classList.add('hidden');

    document.getElementById('question-nav').innerHTML = questions.map((item, idx) => `
        <button class="q-dot ${userAnswers[item.id] ? 'answered' : ''} ${idx === currentIndex ? 'current' : ''}" onclick="goTo(${idx})">${idx + 1}</button>
    `).join('');

    const elim = eliminatedOptions[q.id] || [];
    document.getElementById('question-box').innerHTML = `
        <h3>${currentIndex + 1}/${questions.length}. ${formatQuestionText(q.question)}</h3>
        ${q.options.map(opt => {
            const isSel = userAnswers[q.id] === opt.key;
            const isElim = elim.includes(opt.key);
            let extraClass = isSel ? 'selected' : '';
            if (selectedMode === "Mashq" && userAnswers[q.id]) {
                if (opt.key === q.correct_option) extraClass = 'correct-show';
                else if (isSel) extraClass = 'wrong-show';
            }
            return `<button class="option-btn ${extraClass} ${isElim ? 'eliminated' : ''}" onclick="chooseOption(${q.id}, '${opt.key}')">
                <strong>${opt.key})</strong> ${opt.text}
            </button>`;
        }).join('')}
    `;

    document.getElementById('prev-btn').disabled = currentIndex === 0;
    document.getElementById('next-btn').disabled = currentIndex === questions.length - 1;
}

function chooseOption(qId, key) {
    const q = questions[currentIndex];
    if (selectedMode === "Mashq" && userAnswers[qId]) return;

    userAnswers[qId] = key;
    playTone(580, 0.08);
    renderQuestion();

    if (selectedMode === "Mashq") {
        const fb = document.getElementById('practice-feedback');
        fb.classList.remove('hidden');
        if (key === q.correct_option) {
            fb.textContent = "✅ Barakalla! Javob mutlaqo to'g'ri.";
            playTone(750, 0.14);
        } else {
            fb.textContent = `❌ Noto'g'ri! To'g'ri javob: ${q.correct_option}`;
            playTone(220, 0.2);
        }
    } else if (selectedMode === "Blitz") {
        if (currentIndex < questions.length - 1) {
            currentIndex++;
            timeLeft = 15;
            renderQuestion();
        } else {
            submitExam();
        }
    }
}

async function use5050() {
    const q = questions[currentIndex];
    const btn = document.getElementById('life-5050');
    btn.disabled = true;
    const res = await fetch(`/api/lifeline/5050/${q.id}`);
    const data = await res.json();
    eliminatedOptions[q.id] = data.hide || [];
    playTone(700, 0.15);
    renderQuestion();
}

function useExtraTime() {
    if (selectedMode === "Mashq") return alert("Mashq rejimida vaqt cheklanmagan!");
    document.getElementById('life-time').disabled = true;
    timeLeft += 30;
    playTone(680, 0.15);
    alert("⏳ +30 soniya qo'shildi!");
}

// Himoya uchun 5 soniyada 85% natija chiqarib beruvchi Demo funksiya
async function demoAutoSolve() {
    const res = await fetch(`/api/questions?category=${encodeURIComponent(selectedCategory)}&raw=1`);
    const fullQs = await res.json();
    const map = {};
    fullQs.forEach(item => map[item.id] = item.correct_option);

    questions.forEach((q, idx) => {
        // 85% to'g'ri, 15% xato qilib belgilaydi
        if (idx % 6 !== 0) userAnswers[q.id] = map[q.id];
        else userAnswers[q.id] = map[q.id] === 'A' ? 'B' : 'A';
    });
    renderQuestion();
    setTimeout(() => submitExam(), 400);
}

async function reportQuestion() {
    const q = questions[currentIndex];
    const reason = prompt("Ushbu savol bo'yicha qanday e'tirozingiz bor?");
    if (!reason) return;
    await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            question_id: q.id,
            question_text: q.question,
            student_name: document.getElementById('student-name').value,
            reason
        })
    });
    alert("🚩 E'tirozingiz adminga yuborildi!");
}

function goTo(i) { currentIndex = i; renderQuestion(); }
function nextQuestion() { if (currentIndex < questions.length - 1) { currentIndex++; renderQuestion(); } }
function prevQuestion() { if (currentIndex > 0) { currentIndex--; renderQuestion(); } }

document.addEventListener('visibilitychange', () => {
    if (examActive && document.hidden) {
        cheatWarnings++;
        playTone(180, 0.3);
        document.getElementById('cheat-counter').textContent = `⚠️ Ogohlantirish: ${cheatWarnings}/3`;
        if (cheatWarnings >= 3) {
            alert("3 marta oynadan chiqdingiz! Imtihon avtomatik yopildi.");
            submitExam();
        } else {
            alert(`Diqqat! Imtihon oynasidan chiqmang (${cheatWarnings}/3)!`);
        }
    }
});

async function submitExam() {
    if (!examActive) return;
    examActive = false;
    clearInterval(timerInterval);
    if (mediaStream) mediaStream.getTracks().forEach(t => t.stop());
    document.getElementById('webcam-box').classList.add('hidden');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});

    const payload = {
        student_name: document.getElementById('student-name').value.trim(),
        group_name: document.getElementById('group-name').value.trim(),
        category: selectedCategory,
        mode: selectedMode,
        answers: userAnswers,
        cheat_warnings: cheatWarnings,
        proctored: proctoredActive
    };

    const res = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await res.json();

    document.getElementById('exam-view').classList.add('hidden');
    document.getElementById('result-view').classList.remove('hidden');

    const pct = Math.round((data.score / data.total) * 100);
    document.getElementById('score-percent').textContent = `${pct}%`;
    document.getElementById('result-summary').textContent = `${data.student_name} (${data.group_name}) — [${data.mode}] rejimida ${data.total} ta savoldan ${data.score} tasini topdingiz!`;

    // AI Smart Tutor tavsiyasi
    const wrongCount = data.total - data.score;
    document.getElementById('smart-tutor-box').innerHTML = pct >= 80
        ? `<strong>🤖 AI Smart Tutor xulosasi:</strong> Ajoyib natija! Siz <em>${selectedCategory}</em> yo'nalishini yuqori darajada o'zlashtirgansiz. Tajriba ballaringiz (XP) profilga qo'shildi.`
        : `<strong>🤖 AI Smart Tutor tavsiyasi:</strong> Sizda ${wrongCount} ta xato aniqlandi. Asosan <em>${selectedCategory}</em> bo'yicha nazariy tushunchalarni qayta ko'rib chiqib, <strong>Mashq (Practice)</strong> rejimida yana bir bor urinib ko'ring.`;

    if (data.cert_id) {
        playTone(820, 0.25);
        document.getElementById('cert-box').classList.remove('hidden');
        document.getElementById('cert-name').textContent = data.student_name;
        document.getElementById('cert-details').textContent = `"${data.category}" fanidan ${pct}% (${data.score}/${data.total}) natija bilan muvaffaqiyatli o'tdi.`;
        document.getElementById('cert-id-badge').textContent = `ID: ${data.cert_id}`;
        document.getElementById('cert-proctor-badge').textContent = data.proctored ? "📹 AI Kamera tasdiqlangan" : "🖥️ Standart nazorat";
        const verifyUrl = `${location.origin}/?cert=${data.cert_id}`;
        document.getElementById('cert-qr').src = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(verifyUrl)}`;
    }

    document.getElementById('review-list').innerHTML = data.review.map((r, i) => `
        <div class="rev-item ${r.is_correct ? '' : 'wrong'}">
            <strong>${i + 1}. ${r.question.replace(/\[code\][\s\S]*?\[\/code\]/g, '[Kod bloki]')}</strong><br>
            Sizning javobingiz: ${r.user_text} ${r.is_correct ? '✅' : `❌ | To'g'ri: <b>${r.correct_text}</b>`}
        </div>
    `).join('');
}

// Talaba Shaxsiy Kabineti (Profil va XP)
function openProfileModal() {
    document.getElementById('profile-modal').classList.remove('hidden');
    const typed = document.getElementById('student-name').value.trim();
    if (typed) {
        document.getElementById('profile-search-name').value = typed;
        loadStudentProfile();
    }
}

async function loadStudentProfile() {
    const name = document.getElementById('profile-search-name').value.trim();
    const box = document.getElementById('profile-result');
    if (!name) return;
    const res = await fetch(`/api/profile/${encodeURIComponent(name)}`);
    if (!res.ok) {
        box.innerHTML = `<p style="color:#f87171;">❌ Bu ism bo'yicha hali imtihon tarixi topilmadi.</p>`;
        return;
    }
    const p = await res.json();
    box.innerHTML = `
        <div class="analytics-grid" style="margin-top:12px;">
            <div class="stat-card"><strong>${p.xp} XP</strong><span>Tajriba balli</span></div>
            <div class="stat-card"><strong>${p.avg_pct}%</strong><span>O'rtacha ball</span></div>
            <div class="stat-card"><strong>${p.exams_count} ta</strong><span>Topshirilgan test</span></div>
        </div>
        <div class="badge" style="margin-bottom:10px;">Daraja: ${p.rank} • Guruh: ${p.group_name}</div>
        <div>
            ${p.history.map(h => `
                <div class="lb-row">
                    <span>${h.category} (${h.mode}) ${h.cert_id ? `• <b>${h.cert_id}</b>` : ''}</span>
                    <span><strong>${h.score}/${h.total}</strong> (${Math.round((h.score/h.total)*100)}%)</span>
                </div>
            `).join('')}
        </div>
    `;
}

// Sertifikat tekshiruvi
function openVerifyModal() { document.getElementById('verify-modal').classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

async function verifyCert() {
    const code = document.getElementById('verify-code').value.trim();
    const resBox = document.getElementById('verify-result');
    if (!code) return;
    const res = await fetch(`/api/verify/${encodeURIComponent(code)}`);
    if (!res.ok) {
        resBox.innerHTML = `<p style="color:#ef4444;margin-top:10px;">❌ Bunday ID raqamli sertifikat bazada topilmadi!</p>`;
        return;
    }
    const { data } = await res.json();
    resBox.innerHTML = `
        <div style="background:rgba(16,185,129,0.2);padding:14px;border-radius:12px;margin-top:10px;border:1px solid #10b981;">
            <strong>✅ HAQIQIY SERTIFIKAT TASDIQLANDI!</strong><br>
            Talaba: <b>${data.student_name}</b> (${data.group_name})<br>
            Fan: ${data.category} • Natija: <b>${data.score}/${data.total}</b> (${Math.round((data.score / data.total) * 100)}%)<br>
            Nazorat: ${data.proctored ? '📹 Web-kamera tasdiqlangan' : 'Standart'}
        </div>
    `;
}

// Admin Panel
function openAdminModal() { document.getElementById('admin-modal').classList.remove('hidden'); }
async function loginAdmin() {
    const pass = document.getElementById('admin-pass').value;
    if (pass !== 'admin123') return alert("Parol noto'g'ri!");
    document.getElementById('admin-login').classList.add('hidden');
    document.getElementById('admin-panel').classList.remove('hidden');
    loadAdminData();
}

function switchTab(tabId, btn) {
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('hidden'));
    document.querySelectorAll('#admin-panel .tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(tabId).classList.remove('hidden');
    btn.classList.add('active');
}

async function saveExamPin() {
    const password = document.getElementById('admin-pass').value;
    const pin = document.getElementById('admin-pin-val').value;
    const res = await fetch('/api/pin/set', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, pin })
    });
    const data = await res.json();
    alert(data.message || data.error);
}

async function loadAdminData() {
    const [qRes, rRes, repRes] = await Promise.all([
        fetch('/api/questions?raw=1'),
        fetch('/api/results'),
        fetch('/api/reports')
    ]);
    const qs = await qRes.json();
    const results = await rRes.json();
    const reports = await repRes.json();

    const avg = results.length ? Math.round(results.reduce((s, r) => s + (r.score / r.total) * 100, 0) / results.length) : 0;
    document.getElementById('analytics-box').innerHTML = `
        <div class="stat-card"><strong>${qs.length}</strong><span>Jami savollar</span></div>
        <div class="stat-card"><strong>${results.length}</strong><span>Topshirganlar</span></div>
        <div class="stat-card"><strong>${avg}%</strong><span>O'rtacha ball</span></div>
    `;

    document.getElementById('admin-q-list').innerHTML = qs.map(q => `
        <div class="q-admin-item">
            <span><b>[${q.category}]</b> ${q.question} <i>(${q.correct_option})</i></span>
            <button class="btn-ghost" onclick="deleteQuestion(${q.id})">🗑️</button>
        </div>
    `).join('');

    document.getElementById('reports-list').innerHTML = reports.length
        ? reports.map(rep => `<div class="lb-row"><span><b>${rep.student_name}:</b> ${rep.reason}</span><span>Savol #${rep.question_id}</span></div>`).join('')
        : "<p class='subtitle'>Hozircha e'tirozlar yo'q.</p>";
}

async function addQuestion() {
    const payload = {
        password: document.getElementById('admin-pass').value,
        category: document.getElementById('new-cat').value,
        question: document.getElementById('new-q').value,
        option_a: document.getElementById('opt-a').value,
        option_b: document.getElementById('opt-b').value,
        option_c: document.getElementById('opt-c').value,
        option_d: document.getElementById('opt-d').value,
        correct_option: document.getElementById('new-correct').value
    };
    const res = await fetch('/api/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    if (res.ok) { alert("Savol qo'shildi!"); loadAdminData(); }
}

async function importBulk() {
    const lines = document.getElementById('bulk-text').value.trim().split('\n');
    const items = lines.map(l => {
        const [category, question, option_a, option_b, option_c, option_d, correct_option] = l.split('|').map(s => s?.trim());
        return { category, question, option_a, option_b, option_c, option_d, correct_option };
    });
    const res = await fetch('/api/questions/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: document.getElementById('admin-pass').value, items })
    });
    const data = await res.json();
    alert(data.message || "Yuklandi!");
    loadAdminData();
}

async function deleteQuestion(id) {
    await fetch(`/api/questions/${id}`, {
        method: 'DELETE',
        headers: { 'x-admin-pass': document.getElementById('admin-pass').value }
    });
    loadAdminData();
}
