// ======================================================
// CONFIGURACIÓN
// ======================================================
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwSlcqWHCqh-d_5TBBsDI8J0dl1pdUUtv_O9yVaNZ9sQx73fZxVCWmEhadHhLJXeN5z/exec";
const MAX_ATTEMPTS = 2;
const QUESTIONS_PER_PAGE = 10;
const TEST_TIME_MINUTES = 45; 
const QUESTIONS_TO_SHOW = 40; 

// Variables Globales
let quizDataOriginal = []; // Se llenará desde el JSON
let quizData = [];
let userAnswers = [];
let currentPage = 0;
let currentUser = "";
let timerInterval;
let timeRemaining = TEST_TIME_MINUTES * 60;

// ======================================================
// CARGA INICIAL (FETCH JSON)
// ======================================================
document.addEventListener("DOMContentLoaded", initApp);

async function initApp() {
    try {
        const response = await fetch('preguntas.json');
        if (!response.ok) throw new Error("Error al cargar preguntas");
        quizDataOriginal = await response.json();
        console.log("Preguntas cargadas:", quizDataOriginal.length);
    } catch (error) {
        alert("Error crítico: No se pudieron cargar las preguntas. Si estás abriendo el archivo localmente, asegúrate de usar un servidor local (Live Server).");
        console.error(error);
        document.querySelector('.login-box').innerHTML = "<h3 style='color:red'>Error de carga (CORS). Usa un servidor local.</h3>";
    }
}

// ======================================================
// LÓGICA DE LA APLICACIÓN
// ======================================================

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function checkAccessAndStart() {
    if(quizDataOriginal.length === 0) {
        alert("Las preguntas aún no se han cargado.");
        return;
    }

    const usernameInput = document.getElementById('username');
    currentUser = usernameInput.value.trim().toLowerCase();
    
    if (!currentUser) {
        alert("Por favor, escribe tu nombre.");
        return;
    }

    let attempts = localStorage.getItem('quiz_attempts_' + currentUser);
    attempts = attempts ? parseInt(attempts) : 0;

    if (attempts >= MAX_ATTEMPTS) {
        document.getElementById('access-msg').style.display = 'block';
        document.getElementById('access-msg').innerText = `Lo sentimos, el usuario "${usernameInput.value}" ya ha agotado sus ${MAX_ATTEMPTS} intentos.`;
        return;
    }

    startQuiz();
}

function startQuiz() {
    const storageKey = 'quiz_dataset_' + currentUser;
    const storedData = localStorage.getItem(storageKey);

    if (storedData) {
        quizData = JSON.parse(storedData);
    } else {
        let shuffled = shuffleArray([...quizDataOriginal]);
        quizData = shuffled.slice(0, QUESTIONS_TO_SHOW);
        localStorage.setItem(storageKey, JSON.stringify(quizData));
    }

    userAnswers = new Array(quizData.length).fill(null);
    
    document.getElementById('start-screen').classList.remove('active');
    document.getElementById('quiz-screen').classList.add('active');
    document.getElementById('sidebar').style.display = 'flex';
    
    initSidebar();
    renderPage(0);
    startTimer();
}

function startTimer() {
    updateTimerDisplay();
    timerInterval = setInterval(() => {
        timeRemaining--;
        updateTimerDisplay();
        if (timeRemaining <= 0) {
            clearInterval(timerInterval);
            finishQuiz(true);
        }
    }, 1000);
}

function updateTimerDisplay() {
    const minutes = Math.floor(timeRemaining / 60);
    const seconds = timeRemaining % 60;
    document.getElementById('timer').innerText = 
        `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function renderPage(pageIndex) {
    const container = document.getElementById('quiz-content');
    container.innerHTML = '';
    currentPage = pageIndex;

    const start = pageIndex * QUESTIONS_PER_PAGE;
    const end = Math.min(start + QUESTIONS_PER_PAGE, quizData.length);

    for (let i = start; i < end; i++) {
        const item = quizData[i];
        
        let optionsHTML = '';
        item.options.forEach((opt, optIndex) => {
            const isChecked = userAnswers[i] === optIndex ? 'checked' : '';
            const visualClass = userAnswers[i] === optIndex ? 'selected-visual' : '';
            
            optionsHTML += `
                <label class="option-label ${visualClass}" onclick="selectAnswer(${i}, ${optIndex}, this)">
                    <input type="radio" name="q${i}" value="${optIndex}" ${isChecked}>
                    <span>${String.fromCharCode(97 + optIndex)}) ${opt}</span>
                </label>
            `;
        });

        // Verificamos si hay imagen (local o remota)
        let imgHTML = '';
        if (item.img && item.img.trim() !== "") {
            imgHTML = `
                <div class="ecg-image-container">
                    <img src="${item.img}" class="ecg-image" alt="Imagen Pregunta">
                </div>`;
        }

        container.innerHTML += `
            <div class="question-header">
                <span style="font-weight:bold; color:var(--primary)">Pregunta ${i + 1} de ${quizData.length}</span>
            </div>
            <div class="question-text">${item.q}</div>
            ${imgHTML}
            <div class="options-container">
                ${optionsHTML}
            </div>
            <hr style="margin: 30px 0; border:0; border-top:1px solid var(--border-color);">
        `;
    }

    document.getElementById('page-indicator').innerText = `Página ${currentPage + 1} de ${Math.ceil(quizData.length / QUESTIONS_PER_PAGE)}`;
    document.getElementById('btn-prev').disabled = (currentPage === 0);
    
    const isLastPage = (end === quizData.length);
    document.getElementById('btn-next').style.display = isLastPage ? 'none' : 'block';
    document.getElementById('btn-finish').style.display = isLastPage ? 'block' : 'none';

    document.querySelector('.main-content').scrollTop = 0;
    
    updateSidebarUI();
}

function changePage(delta) {
    renderPage(currentPage + delta);
}

window.selectAnswer = function(globalIndex, optionIndex, labelElement) {
    userAnswers[globalIndex] = optionIndex;
    
    const inputs = document.getElementsByName('q' + globalIndex);
    inputs.forEach(input => input.parentElement.classList.remove('selected-visual'));
    labelElement.classList.add('selected-visual');
    labelElement.querySelector('input').checked = true;

    updateSidebarUI();
}

function initSidebar() {
    const grid = document.getElementById('nav-grid');
    grid.innerHTML = '';
    for (let i = 0; i < quizData.length; i++) {
        const div = document.createElement('div');
        div.className = 'nav-item';
        div.innerText = i + 1;
        div.onclick = () => {
            const targetPage = Math.floor(i / QUESTIONS_PER_PAGE);
            renderPage(targetPage);
        };
        grid.appendChild(div);
    }
}

function updateSidebarUI() {
    const items = document.querySelectorAll('.nav-item');
    items.forEach((item, idx) => {
        if (userAnswers[idx] !== null) {
            item.classList.add('answered');
        } else {
            item.classList.remove('answered');
        }
        
        const start = currentPage * QUESTIONS_PER_PAGE;
        const end = start + QUESTIONS_PER_PAGE;
        if (idx >= start && idx < end) {
            item.classList.add('current');
        } else {
            item.classList.remove('current');
        }
    });
}

function finishQuiz(isAutoSubmit = false) {
    clearInterval(timerInterval); 

    if (!isAutoSubmit) {
        const unanswered = userAnswers.filter(a => a === null).length;
        if (unanswered > 0) {
            if (!confirm(`Tienes ${unanswered} preguntas sin responder. ¿Seguro que quieres finalizar?`)) {
                startTimer(); 
                return;
            }
        }
    }

    document.getElementById('quiz-screen').classList.remove('active');
    document.getElementById('sidebar').style.display = 'none';
    document.getElementById('loading-screen').classList.add('active');

    let score = 0;
    let details = [];
    
    quizData.forEach((q, idx) => {
        const isCorrect = (userAnswers[idx] === q.correct);
        if (isCorrect) score++;
        
        details.push({
            pregunta: idx + 1,
            textoPregunta: q.q,
            respuestaUsuario: userAnswers[idx] !== null ? q.options[userAnswers[idx]] : "BLANCO",
            esCorrecta: isCorrect
        });
    });

    let attempts = parseInt(localStorage.getItem('quiz_attempts_' + currentUser) || 0);
    localStorage.setItem('quiz_attempts_' + currentUser, attempts + 1);

    fetch(GOOGLE_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            nombre: currentUser,
            aciertos: score,
            total: quizData.length,
            respuestas: details
        })
    }).then(() => {
        showResults(score);
    }).catch(err => {
        alert("Error de conexión, pero se mostrará tu nota.");
        showResults(score);
    });
}

function showResults(score) {
    document.getElementById('loading-screen').classList.remove('active');
    document.getElementById('result-screen').classList.add('active');
    
    const percentage = ((score / quizData.length) * 100).toFixed(1);
    let timeUsed = (TEST_TIME_MINUTES * 60) - timeRemaining;
    let minutesUsed = Math.floor(timeUsed / 60);
    let secondsUsed = timeUsed % 60;

    document.getElementById('score-box').innerHTML = `
        Nota: <b>${percentage}%</b> <br>
        <span style="font-size:1rem; color:#666">(${score} de ${quizData.length} aciertos)</span><br>
        <span style="font-size:1rem; color:#666">Tiempo: ${minutesUsed}m ${secondsUsed}s</span>
    `;

    const container = document.getElementById('review-container');
    container.innerHTML = '<h3 style="color:var(--primary)">Revisión de respuestas:</h3>';
    
    quizData.forEach((q, idx) => {
        const userAns = userAnswers[idx];
        const isCorrect = (userAns === q.correct);
        const isBlank = (userAns === null);
        
        let statusClass = 'res-wrong';
        let icon = '<i class="fas fa-times status-icon"></i>';
        let feedbackHTML = '';

        if (isBlank) {
            statusClass = 'res-blank';
            icon = '<span class="status-icon" style="color:#666; font-weight:bold;">SIN RESPONDER</span>';
        } else if (isCorrect) {
            statusClass = 'res-correct';
            icon = '<i class="fas fa-check status-icon"></i>';
            feedbackHTML = `<div class="feedback-box feedback-pos">${q.feedbackPos}</div>`;
        } else {
            feedbackHTML = `<div class="feedback-box feedback-neg">${q.feedbackNeg}</div>`;
        }

        let optionsReview = '';
        q.options.forEach((opt, optIdx) => {
            let style = '';
            if (optIdx === q.correct) {
                if (!isBlank) style = 'font-weight:bold; color:var(--correct-border);'; 
            } 
            else if (optIdx === userAns && !isCorrect && !isBlank) {
                style = 'font-weight:bold; color:var(--wrong-border); text-decoration:line-through';
            }
            optionsReview += `<div style="${style}">• ${opt}</div>`;
        });

        let imgHTML = '';
        if (q.img && q.img.trim() !== "") {
            imgHTML = `
                <div class="ecg-image-container">
                    <img src="${q.img}" class="ecg-image" style="max-width:300px">
                </div>`;
        }

        container.innerHTML += `
            <div class="option-label ${statusClass}" style="flex-direction:column; cursor:default; margin-bottom:15px;">
                <div style="display:flex; width:100%; justify-content:space-between; align-items:center;">
                    <b style="margin-right:10px;">${idx + 1}. ${q.q}</b>
                    ${icon}
                </div>
                ${imgHTML}
                <div style="margin-top:10px; font-size:0.9rem; width:100%;">
                    ${optionsReview}
                </div>
                ${feedbackHTML}
            </div>
        `;
    });
}

function toggleAccessibility() {
    document.body.classList.toggle('accessibility-mode');
}

// Seguridad
document.addEventListener('contextmenu', event => event.preventDefault());
document.addEventListener('keydown', event => {
    if (event.ctrlKey && (event.key === 'c' || event.key === 'v' || event.key === 'u' || event.key === 's')) {
        event.preventDefault();
    }
});
document.onselectstart = function() { return false; };