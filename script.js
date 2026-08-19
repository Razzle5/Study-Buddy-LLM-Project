/**
 * INSTRUKSI PENGGUNAAN API KEY:
 * 1. Dapatkan API Key gratis dari Google AI Studio (https://aistudio.google.com/app/apikey)
 * 2. Ganti nilai "MASUKKAN_API_KEY_KAMU_DI_SINI" di bawah ini dengan API Key milikmu.
 * 3. Simpan file ini, lalu buka file index.html di browser.
 */

// Vercel Serverless Function Endpoint
const API_URL = '/api/chat';

const SYSTEM_PROMPT = `Kamu adalah Study Buddy, asisten belajar yang ramah, sabar, lucu, dan menyenangkan untuk siswa sekolah (SD hingga SMA). 
Jawab semua pertanyaan dalam Bahasa Indonesia yang jelas, terstruktur, dan mudah dipahami oleh siswa. 
Gunakan analogi sederhana dan contoh nyata jika memungkinkan.
Jika pertanyaan di luar topik pelajaran sekolah, arahkan pengguna dengan sopan untuk bertanya seputar pelajaran saja.
Gunakan emoji sesekali agar terasa lebih ramah dan menyenangkan.`;

// Elemen DOM
const chatContainer = document.getElementById('chat-container');
const welcomeScreen = document.getElementById('welcome-screen');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const newChatBtn = document.getElementById('new-chat-btn');
const typingIndicator = document.getElementById('typing-indicator');
const shortcutBtns = document.querySelectorAll('.shortcut-btn');
const apiKeyWarning = document.getElementById('api-key-warning');

// State Aplikasi
let chatHistory = [];

// Inisialisasi Aplikasi
function init() {
    // Peringatan API Key dihapus karena sekarang ditangani di backend (Serverless Function)

    // Memuat riwayat chat dari sessionStorage jika ada
    const savedHistory = sessionStorage.getItem('studyBuddyHistory');
    if (savedHistory) {
        try {
            chatHistory = JSON.parse(savedHistory);
            if (chatHistory.length > 0) {
                welcomeScreen.classList.add('hidden');
                renderHistory();
            }
        } catch (e) {
            console.error('Gagal memuat riwayat:', e);
        }
    }

    // Event Listeners
    sendBtn.addEventListener('click', handleSend);

    // Dukungan tombol Enter untuk mengirim pesan
    messageInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    });

    // Auto-resize textarea menyesuaikan tinggi teks
    messageInput.addEventListener('input', function () {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
        if (this.value === '') {
            this.style.height = 'auto'; // Reset saat kosong
        }
    });

    // Tombol Mulai Percakapan Baru
    newChatBtn.addEventListener('click', () => {
        // Reset state
        chatHistory = [];
        sessionStorage.removeItem('studyBuddyHistory');

        // Reset UI
        chatContainer.innerHTML = '';
        chatContainer.appendChild(welcomeScreen);
        welcomeScreen.classList.remove('hidden');
        messageInput.value = '';
        messageInput.style.height = 'auto';
    });

    // Tombol Shortcut Pertanyaan
    shortcutBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Hilangkan emoji di awal teks jika ada saat dimasukkan ke input
            const text = btn.textContent.replace(/^[\u{1F300}-\u{1F9FF}\s]+/u, '').trim();
            messageInput.value = text;
            handleSend();
        });
    });
}

// Menangani Pengiriman Pesan
async function handleSend() {
    const text = messageInput.value.trim();
    if (!text) return;

    // Pengecekan API Key dihapus karena sudah dipindahkan ke sisi server (Vercel)

    // Bersihkan input area
    messageInput.value = '';
    messageInput.style.height = 'auto';

    // Sembunyikan layar sambutan
    welcomeScreen.classList.add('hidden');

    // Tampilkan pesan user ke UI dan simpan di riwayat
    appendMessage('user', text);
    chatHistory.push({ role: 'user', parts: [{ text }] });
    saveHistory();

    // Tampilkan indikator mengetik
    typingIndicator.classList.remove('hidden');
    scrollToBottom();

    // Panggil API Gemini
    try {
        const response = await callGeminiAPI();

        // Sembunyikan indikator mengetik
        typingIndicator.classList.add('hidden');

        if (response && response.candidates && response.candidates.length > 0) {
            const botText = response.candidates[0].content.parts[0].text;

            // Tampilkan pesan bot ke UI dan simpan di riwayat
            appendMessage('bot', botText);
            chatHistory.push({ role: 'model', parts: [{ text: botText }] });
            saveHistory();
        } else {
            throw new Error("Format respons tidak sesuai atau kosong");
        }
    } catch (error) {
        console.error("API Error:", error);
        typingIndicator.classList.add('hidden');

        // Tampilkan pesan error spesifik jika ada
        const errorMessage = error.message.includes('API key belum dikonfigurasi') 
            ? "⚠️ Sepertinya API Key belum diatur di Vercel. Pastikan kamu sudah menambahkan GEMINI_API_KEY di Vercel Environment Variables dan melakukan REDEPLOY." 
            : `Ups, terjadi kesalahan: ${error.message}. Coba ketik pertanyaanmu lagi ya! 😔`;

        // Tampilkan pesan error
        appendMessage('bot', errorMessage, true);

        // Hapus pesan user terakhir dari riwayat agar tidak merusak konteks selanjutnya
        chatHistory.pop();
        saveHistory();
    }
}

// Memanggil Gemini API dengan fetch
async function callGeminiAPI() {
    const requestBody = {
        systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }]
        },
        contents: chatHistory,
        generationConfig: {
            temperature: 0.7, // Sedikit kreatif tapi tetap faktual
            maxOutputTokens: 2048,
        }
    };

    const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
        let errorMsg = `HTTP error! status: ${response.status}`;
        try {
            const errorData = await response.json();
            errorMsg = errorData.error || errorMsg;
        } catch(e) {}
        throw new Error(errorMsg);
    }

    return await response.json();
}

// Menambahkan pesan ke antarmuka pengguna (UI)
function appendMessage(sender, text, isError = false) {
    const row = document.createElement('div');
    row.className = `message-row ${sender} ${isError ? 'error' : ''}`;

    const avatar = document.createElement('div');
    avatar.className = 'msg-avatar';
    avatar.textContent = sender === 'user' ? '👤' : '🤓';

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';

    // Gunakan markdown parser sederhana untuk balasan bot (kecuali error string murni)
    if (sender === 'bot') {
        bubble.innerHTML = parseMarkdown(text);
    } else {
        bubble.textContent = text;
    }

    row.appendChild(avatar);
    row.appendChild(bubble);
    chatContainer.appendChild(row);

    scrollToBottom();
}

// Merender ulang seluruh riwayat percakapan (digunakan saat halaman dimuat ulang)
function renderHistory() {
    chatContainer.innerHTML = '';
    chatContainer.appendChild(welcomeScreen);

    chatHistory.forEach(msg => {
        const sender = msg.role === 'model' ? 'bot' : 'user';
        appendMessage(sender, msg.parts[0].text);
    });
}

// Menyimpan riwayat ke sessionStorage
function saveHistory() {
    sessionStorage.setItem('studyBuddyHistory', JSON.stringify(chatHistory));
}

// Menggulir chat ke bagian paling bawah
function scrollToBottom() {
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

// Fungsi sederhana untuk mengubah Markdown menjadi HTML
function parseMarkdown(text) {
    if (!text) return '';

    let html = text;

    // Melindungi HTML tag agar tidak dieksekusi sebagai XSS (Basic sanitization)
    html = html.replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Code blocks: ```code```
    html = html.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');

    // Inline code: `code`
    html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');

    // Bold: **text**
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    // Italic: *text* atau _text_
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    html = html.replace(/_([^_]+)_/g, '<em>$1</em>');

    // Unordered Lists: - item atau * item
    html = html.replace(/(?:^|\n)\s*[-*]\s+(.+)/g, '\n<ul><li>$1</li></ul>');
    // Gabungkan list yang berdekatan
    html = html.replace(/<\/ul>\n<ul>/g, '\n');

    // Ordered Lists: 1. item
    html = html.replace(/(?:^|\n)\s*\d+\.\s+(.+)/g, '\n<ol><li>$1</li></ol>');
    // Gabungkan list yang berdekatan
    html = html.replace(/<\/ol>\n<ol>/g, '\n');

    // Paragraphs (pisahkan berdasarkan baris ganda)
    const paragraphs = html.split(/\n{2,}/);
    html = paragraphs.map(p => {
        // Jangan bungkus dengan <p> jika elemen sudah berupa pre, ul, atau ol
        if (p.trim().startsWith('<pre') || p.trim().startsWith('<ul') || p.trim().startsWith('<ol')) {
            return p;
        }
        return `<p>${p.replace(/\n/g, '<br>')}</p>`;
    }).join('');

    return html;
}

// Jalankan aplikasi
init();
