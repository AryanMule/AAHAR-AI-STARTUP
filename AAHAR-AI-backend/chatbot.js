// ============================================================
// AAHAR-AI — Chatbot Frontend Logic
// ============================================================

let chatHistory = [];
const MAX_HISTORY = 10;

function toggleChatbot() {
    const windowEl = document.getElementById('chatbot-window');
    const triggerEl = document.getElementById('chatbot-trigger');
    const dotEl = document.getElementById('chatbot-dot');

    if (windowEl.style.display === 'none' || !windowEl.style.display) {
        windowEl.style.display = 'flex';
        windowEl.classList.add('open');
        dotEl.style.display = 'none'; // clear notification dot
        
        // Scroll to bottom
        const msgContainer = document.getElementById('chatbot-messages');
        msgContainer.scrollTop = msgContainer.scrollHeight;
        
        // Focus input
        document.getElementById('chatbot-input').focus();
    } else {
        windowEl.classList.remove('open');
        setTimeout(() => {
            windowEl.style.display = 'none';
        }, 300); // match transition
    }
}

function sendSuggestion(text) {
    document.getElementById('chatbot-input').value = text;
    handleChatSubmit(new Event('submit'));
}

async function handleChatSubmit(e) {
    if (e) e.preventDefault();

    const inputEl = document.getElementById('chatbot-input');
    const message = inputEl.value.trim();
    if (!message) return;

    // Clear input
    inputEl.value = '';

    // Render User Message
    appendMessage('user', message);

    // Render Typing Indicator
    const typingId = appendTypingIndicator();

    try {
        // Prepare request history
        const formattedHistory = chatHistory.map(item => ({
            role: item.role,
            content: item.text
        }));

        // Send API request
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: getAuthHeaders(), // Shared token headers
            body: JSON.stringify({
                message: message,
                history: formattedHistory
            })
        });

        // Remove typing indicator
        removeTypingIndicator(typingId);

        const result = await response.json();

        if (!response.ok) {
            appendMessage('bot', `⚠️ Error: ${result.error || 'Failed to get answer'}`);
            return;
        }

        // Render Bot Message
        appendMessage('bot', result.response);

        // Keep local history
        chatHistory.push({ role: 'user', text: message });
        chatHistory.push({ role: 'assistant', text: result.response });

        // Cap history
        if (chatHistory.length > MAX_HISTORY * 2) {
            chatHistory = chatHistory.slice(-MAX_HISTORY * 2);
        }

    } catch (err) {
        removeTypingIndicator(typingId);
        appendMessage('bot', `⚠️ Connection error: Failed to reach the server.`);
    }
}

function appendMessage(role, text) {
    const container = document.getElementById('chatbot-messages');
    const msgDiv = document.createElement('div');
    msgDiv.className = `chat-message ${role}`;
    
    // Parse simple markdown & custom emoji styling
    msgDiv.innerHTML = formatChatMarkdown(text);
    
    container.appendChild(msgDiv);
    container.scrollTop = container.scrollHeight;
}

function appendTypingIndicator() {
    const container = document.getElementById('chatbot-messages');
    const typingDiv = document.createElement('div');
    const id = 'typing_' + Date.now();
    
    typingDiv.id = id;
    typingDiv.className = 'chat-message bot typing';
    typingDiv.innerHTML = `
        <div class="typing-indicator">
            <span></span>
            <span></span>
            <span></span>
        </div>
    `;
    
    container.appendChild(typingDiv);
    container.scrollTop = container.scrollHeight;
    return id;
}

function removeTypingIndicator(id) {
    const indicator = document.getElementById(id);
    if (indicator) indicator.remove();
}

function formatChatMarkdown(text) {
    if (!text) return '';
    
    // Escape HTML to prevent XSS
    let escaped = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
        
    // Bold: **text**
    escaped = escaped.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    
    // Italic: *text*
    escaped = escaped.replace(/\*(.*?)\*/g, '<em>$1</em>');
    
    // Inline code: `code`
    escaped = escaped.replace(/`([^`]+)`/g, '<code>$1</code>');
    
    // Line breaks
    escaped = escaped.replace(/\n/g, '<br>');
    
    // Alert styling for warning icons
    escaped = escaped.replace(/🚨/g, '<span class="chat-alert danger">🚨</span>');
    escaped = escaped.replace(/⚠️/g, '<span class="chat-alert warning">⚠️</span>');
    escaped = escaped.replace(/✅/g, '<span class="chat-alert safe">✅</span>');

    return escaped;
}
