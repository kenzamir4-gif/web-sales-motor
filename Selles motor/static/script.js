let allMotors = [];
let currentBrand = 'all';
let currentMotorId = null;
let chatHistory = [];

async function fetchMotors() {
    try {
        const response = await fetch('/api/motors');
        allMotors = await response.json();
        renderCatalog();
        setupFilters();
        setupSearch();
    } catch (error) {
        console.error("Gagal ambil data:", error);
    }
}

function renderCatalog(filteredData = null) {
    const listContainer = document.getElementById('motor-list');
    if (!listContainer) return;

    let dataToShow = filteredData || allMotors;
    if (currentBrand !== 'all' && !filteredData) {
        dataToShow = allMotors.filter(m => m.brand === currentBrand);
    }

    listContainer.innerHTML = '';
    if (dataToShow.length === 0) {
        listContainer.innerHTML = '<p style="text-align:center;">Tidak ditemukan.</p>';
        return;
    }

    dataToShow.forEach(motor => {
        const card = document.createElement('div');
        card.className = 'card';
        card.onclick = () => window.location.href = `/chat?id=${motor.id}`;
        
        let initial = motor.brand.charAt(0);
        let bgClass = 'bg-honda';
        if(motor.brand === 'Yamaha') bgClass = 'bg-yamaha';
        if(motor.brand === 'Kawasaki') bgClass = 'bg-kawasaki';
        if(motor.brand === 'Vespa') bgClass = 'bg-vespa';

        card.innerHTML = `
             <div class="brand-avatar ${bgClass}">${initial}</div>
             <div class="info">
                <div class="brand-label">${motor.brand}</div>
                <h3>${motor.nama}</h3>
                <div class="price">${motor.harga}</div>
                <div class="dp-badge">Admin ${motor.dp}</div>
            </div>
        `;
        listContainer.appendChild(card);
    });
}

function setupFilters() {
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentBrand = e.target.dataset.brand;
            document.getElementById('searchBox').value = '';
            renderCatalog();
        });
    });
}

function setupSearch() {
    const searchBox = document.getElementById('searchBox');
    if(searchBox) {
        searchBox.addEventListener('keyup', (e) => {
            const val = e.target.value.toLowerCase();
            const filtered = allMotors.filter(m => m.nama.toLowerCase().includes(val));
            renderCatalog(filtered);
        });
    }
}

async function initChatPage() {
    const urlParams = new URLSearchParams(window.location.search);
    currentMotorId = urlParams.get('id');

    if (!currentMotorId) return;

    try {
        const res = await fetch(`/api/motor/${currentMotorId}`);
        const motor = await res.json();
        
        if(motor.error) {
            addBubble("Motor tidak ditemukan.", "msg-ai");
            return;
        }
        startChatScenario(motor);
    } catch (error) {
        console.error(error);
    }
}

function startChatScenario(motor) {
    sendMessageToAI(`Halo, saya melihat ${motor.nama}. Sapa saya dan tampilkan gambarnya!`, true);

    setTimeout(() => {
        let tableHTML = `<div style="margin-bottom:5px;">Detail Harga: <b>${motor.nama}</b></div>
                         <div style="font-size:0.85rem;">Harga OTR: ${motor.harga}<br>Biaya Admin: ${motor.dp}</div>
                         <hr style="margin:5px 0; border:0; border-top:1px solid #eee;">
                         <table class="chat-table">`;
        motor.cicilan.forEach(c => {
            tableHTML += `<tr><td>${c.bulan}x</td><td>Rp ${c.bayar}</td></tr>`;
        });
        tableHTML += `</table>`;
        addBubble(tableHTML, "msg-ai");
    }, 2500);

    setTimeout(() => {
        showActionButtons(motor);
    }, 6000);
}

function showActionButtons(motor) {
    // === LINK FORMULIR BARU (SESUAI REQUEST) ===
    const linkForm = "https://docs.google.com/forms/d/e/1FAIpQLSddiX_dF-9J3W_IwZHUveXTTom6EY--5-PKs6LzznsFxrziFQ/viewform?usp=dialog";
    
    const waNum = "628978137392";
    const waMsg = `Halo Mas Akmal Adji, saya mau konfirmasi pengajuan kredit *${motor.nama}*. Data sudah saya isi di form.`;
    const linkWA = `https://wa.me/${waNum}?text=${encodeURIComponent(waMsg)}`;

    addBubble("Isi formulir & Chat Sales Akmal Adji di bawah ini 👇", "msg-ai");
    
    setTimeout(() => {
        const btns = `
            <a href="${linkForm}" class="btn-action btn-form" target="_blank">📝 Isi Formulir</a>
            <a href="${linkWA}" class="btn-action btn-wa" target="_blank">💬 Chat Akmal Adji</a>
        `;
        addCustomHTML(btns);
    }, 800);
}

async function sendMessageToAI(msg, isHidden = false) {
    if (!isHidden) addBubble(msg, "msg-user");
    
    const loadingId = addLoadingBubble();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
        const response = await fetch('/api/chat_ai', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                message: msg,
                motor_id: parseInt(currentMotorId),
                history: chatHistory
            }),
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);

        if (!response.ok) throw new Error("Server Error");

        const data = await response.json();
        removeBubble(loadingId);
        addBubble(data.reply, "msg-ai");

        chatHistory.push({role: "user", parts: [{text: msg}]});
        chatHistory.push({role: "model", parts: [{text: data.reply}]});

    } catch (e) {
        removeBubble(loadingId);
        if (e.name === 'AbortError') {
            addBubble("⚠️ **Koneksi lambat.** Coba kirim ulang ya kak!", "msg-ai");
        } else {
            console.error(e);
            addBubble("⚠️ Maaf kak, ada gangguan teknis. Coba refresh.", "msg-ai");
        }
    }
}

async function sendMessage() {
    const input = document.getElementById('userInput');
    const msg = input.value.trim();
    if(!msg) return;

    input.value = '';
    sendMessageToAI(msg, false);
}

function handleEnter(e) {
    if (e.key === 'Enter') sendMessage();
}

function addBubble(html, cls) {
    const box = document.getElementById('chat-box');
    const div = document.createElement('div');
    div.className = `message ${cls}`;
    if(!html.includes("<")) html = html.replace(/\n/g, "<br>");
    div.innerHTML = html;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
}

function addCustomHTML(html) {
    const box = document.getElementById('chat-box');
    const div = document.createElement('div');
    div.style.width = "85%";
    div.innerHTML = html;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
}

function addLoadingBubble() {
    const id = "load-" + Date.now();
    const box = document.getElementById('chat-box');
    const div = document.createElement('div');
    div.className = "message msg-ai";
    div.id = id;
    div.innerHTML = "<i>Sedang mengetik...</i>";
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return id;
}

function removeBubble(id) {
    const el = document.getElementById(id);
    if(el) el.remove();
}