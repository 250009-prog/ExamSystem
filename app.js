let timerInterval;
let timeRemaining = 300;

async function startExam() {
    const name = document.getElementById('student-name').value.trim();
    if (!name) {
        alert("Iltimos, ismingizni kiriting!");
        return;
    }

    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('exam-screen').classList.remove('hidden');

    const response = await fetch('http://localhost:3000/api/questions');
    const questions = await response.json();

    const container = document.getElementById('questions-container');
    container.innerHTML = '';

    questions.forEach((q, index) => {
        container.innerHTML += `
            <div class="question-card">
                <p><strong>${index + 1}. ${q.question_text}</strong></p>
                <label class="option-label">
                    <input type="radio" name="q_${q.id}" value="option_a"> ${q.option_a}
                </label>
                <label class="option-label">
                    <input type="radio" name="q_${q.id}" value="option_b"> ${q.option_b}
                </label>
                <label class="option-label">
                    <input type="radio" name="q_${q.id}" value="option_c"> ${q.option_c}
                </label>
            </div>
        `;
    });

    startTimer();
}

function startTimer() {
    timerInterval = setInterval(() => {
        timeRemaining--;
        const minutes = Math.floor(timeRemaining / 60);
        const seconds = timeRemaining % 60;
        document.getElementById('time-left').textContent = 
            `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

        if (timeRemaining <= 0) {
            clearInterval(timerInterval);
            alert("Vaqt tugadi! Javoblar avtomatik yuborilmoqda.");
            submitExam();
        }
    }, 1000);
}

async function submitExam() {
    clearInterval(timerInterval);
    const student_name = document.getElementById('student-name').value.trim();
    const answers = {};

    const selectedInputs = document.querySelectorAll('input[type="radio"]:checked');
    selectedInputs.forEach(input => {
        const questionId = input.name.split('_')[1];
        answers[questionId] = input.value;
    });

    const response = await fetch('http://localhost:3000/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_name, answers })
    });

    const result = await response.json();

    document.getElementById('exam-screen').classList.add('hidden');
    document.getElementById('result-screen').classList.remove('hidden');
    document.getElementById('result-text').textContent = 
        `${result.student_name}, siz ${result.total} ta savoldan ${result.score} tasiga to'g'ri javob berdingiz!`;
}