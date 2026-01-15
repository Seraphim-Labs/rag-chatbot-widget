(function() {
  'use strict';

  // Get configuration from script tag
  const scriptTag = document.currentScript;
  const baseUrl = scriptTag?.src ? new URL(scriptTag.src).origin : window.location.origin;
  const botId = scriptTag?.dataset?.botId || 'default';
  const position = scriptTag?.dataset?.position || 'right';
  const offset = parseInt(scriptTag?.dataset?.offset || '20', 10);

  // State
  let isOpen = false;
  let isLoading = false;
  let chatHistory = [];
  let config = {
    name: 'Assistant',
    welcomeMessage: 'Hello! How can I help you today?',
    primaryColor: '#6366f1'
  };

  // Create widget container
  const container = document.createElement('div');
  container.id = 'rag-chatbot-widget';
  container.innerHTML = `
    <style>
      #rag-chatbot-widget {
        --primary: ${config.primaryColor};
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 14px;
        line-height: 1.5;
        position: fixed;
        bottom: ${offset}px;
        ${position}: ${offset}px;
        z-index: 999999;
      }

      #rag-chatbot-widget * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }

      .rcw-button {
        width: 60px;
        height: 60px;
        border-radius: 50%;
        background: var(--primary);
        border: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 20px rgba(0,0,0,0.2);
        transition: transform 0.2s, box-shadow 0.2s;
      }

      .rcw-button:hover {
        transform: scale(1.05);
        box-shadow: 0 6px 25px rgba(0,0,0,0.3);
      }

      .rcw-button svg {
        width: 28px;
        height: 28px;
        fill: white;
      }

      .rcw-window {
        display: none;
        position: absolute;
        bottom: 70px;
        ${position}: 0;
        width: 380px;
        height: 520px;
        background: white;
        border-radius: 16px;
        box-shadow: 0 10px 40px rgba(0,0,0,0.2);
        overflow: hidden;
        flex-direction: column;
      }

      .rcw-window.open {
        display: flex;
        animation: rcw-slideIn 0.3s ease;
      }

      @keyframes rcw-slideIn {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }

      .rcw-header {
        background: var(--primary);
        color: white;
        padding: 16px 20px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      .rcw-header-title {
        font-weight: 600;
        font-size: 16px;
      }

      .rcw-header-status {
        font-size: 12px;
        opacity: 0.8;
      }

      .rcw-close {
        background: none;
        border: none;
        color: white;
        cursor: pointer;
        padding: 4px;
        opacity: 0.8;
        transition: opacity 0.2s;
      }

      .rcw-close:hover { opacity: 1; }

      .rcw-messages {
        flex: 1;
        overflow-y: auto;
        padding: 16px;
        background: #f8fafc;
      }

      .rcw-message {
        margin-bottom: 12px;
        display: flex;
        flex-direction: column;
      }

      .rcw-message.user {
        align-items: flex-end;
      }

      .rcw-message.assistant {
        align-items: flex-start;
      }

      .rcw-bubble {
        max-width: 85%;
        padding: 10px 14px;
        border-radius: 16px;
        word-wrap: break-word;
      }

      .rcw-message.user .rcw-bubble {
        background: var(--primary);
        color: white;
        border-bottom-right-radius: 4px;
      }

      .rcw-message.assistant .rcw-bubble {
        background: white;
        color: #1e293b;
        border-bottom-left-radius: 4px;
        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
      }

      .rcw-typing {
        display: flex;
        gap: 4px;
        padding: 12px 14px;
      }

      .rcw-typing span {
        width: 8px;
        height: 8px;
        background: #94a3b8;
        border-radius: 50%;
        animation: rcw-bounce 1.4s infinite;
      }

      .rcw-typing span:nth-child(2) { animation-delay: 0.2s; }
      .rcw-typing span:nth-child(3) { animation-delay: 0.4s; }

      @keyframes rcw-bounce {
        0%, 80%, 100% { transform: translateY(0); }
        40% { transform: translateY(-6px); }
      }

      .rcw-input-area {
        padding: 12px 16px;
        background: white;
        border-top: 1px solid #e2e8f0;
        display: flex;
        gap: 8px;
      }

      .rcw-input {
        flex: 1;
        padding: 10px 14px;
        border: 1px solid #e2e8f0;
        border-radius: 24px;
        font-size: 14px;
        outline: none;
        transition: border-color 0.2s;
      }

      .rcw-input:focus {
        border-color: var(--primary);
      }

      .rcw-send {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background: var(--primary);
        border: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 0.2s;
      }

      .rcw-send:hover { transform: scale(1.05); }
      .rcw-send:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }

      .rcw-send svg {
        width: 18px;
        height: 18px;
        fill: white;
      }

      .rcw-powered {
        text-align: center;
        padding: 8px;
        font-size: 11px;
        color: #94a3b8;
        background: white;
      }

      @media (max-width: 420px) {
        .rcw-window {
          width: calc(100vw - 40px);
          height: calc(100vh - 120px);
          bottom: 80px;
          ${position}: 10px;
        }
      }
    </style>

    <div class="rcw-window" id="rcw-window">
      <div class="rcw-header">
        <div>
          <div class="rcw-header-title" id="rcw-title">${config.name}</div>
          <div class="rcw-header-status">Online</div>
        </div>
        <button class="rcw-close" id="rcw-close" aria-label="Close chat">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
          </svg>
        </button>
      </div>
      <div class="rcw-messages" id="rcw-messages"></div>
      <div class="rcw-input-area">
        <input type="text" class="rcw-input" id="rcw-input" placeholder="Type a message..." />
        <button class="rcw-send" id="rcw-send" aria-label="Send message">
          <svg viewBox="0 0 24 24"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
        </button>
      </div>
      <div class="rcw-powered">Powered by AI</div>
    </div>

    <button class="rcw-button" id="rcw-toggle" aria-label="Open chat">
      <svg viewBox="0 0 24 24" id="rcw-icon-chat">
        <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/>
      </svg>
      <svg viewBox="0 0 24 24" id="rcw-icon-close" style="display:none">
        <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
      </svg>
    </button>
  `;

  // Add to page
  document.body.appendChild(container);

  // Get elements
  const toggleBtn = document.getElementById('rcw-toggle');
  const closeBtn = document.getElementById('rcw-close');
  const chatWindow = document.getElementById('rcw-window');
  const messagesEl = document.getElementById('rcw-messages');
  const inputEl = document.getElementById('rcw-input');
  const sendBtn = document.getElementById('rcw-send');
  const iconChat = document.getElementById('rcw-icon-chat');
  const iconClose = document.getElementById('rcw-icon-close');
  const titleEl = document.getElementById('rcw-title');

  // Load config
  async function loadConfig() {
    try {
      const res = await fetch(`${baseUrl}/api/config`, {
        headers: { 'X-Bot-Id': botId }
      });
      const data = await res.json();
      if (data.name) {
        config = { ...config, ...data };
        titleEl.textContent = config.name;
        container.style.setProperty('--primary', config.primaryColor);
      }
    } catch (e) {
      console.log('Using default config');
    }
  }

  // Toggle chat window
  function toggleChat() {
    isOpen = !isOpen;
    chatWindow.classList.toggle('open', isOpen);
    iconChat.style.display = isOpen ? 'none' : 'block';
    iconClose.style.display = isOpen ? 'block' : 'none';

    if (isOpen && messagesEl.children.length === 0) {
      addMessage(config.welcomeMessage, 'assistant');
    }

    if (isOpen) {
      inputEl.focus();
    }
  }

  // Add message to chat
  function addMessage(content, role) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `rcw-message ${role}`;
    msgDiv.innerHTML = `<div class="rcw-bubble">${escapeHtml(content)}</div>`;
    messagesEl.appendChild(msgDiv);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  // Show typing indicator
  function showTyping() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'rcw-message assistant';
    typingDiv.id = 'rcw-typing';
    typingDiv.innerHTML = `
      <div class="rcw-bubble rcw-typing">
        <span></span><span></span><span></span>
      </div>
    `;
    messagesEl.appendChild(typingDiv);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function hideTyping() {
    const typing = document.getElementById('rcw-typing');
    if (typing) typing.remove();
  }

  // Escape HTML
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Send message
  async function sendMessage() {
    const message = inputEl.value.trim();
    if (!message || isLoading) return;

    addMessage(message, 'user');
    inputEl.value = '';
    isLoading = true;
    sendBtn.disabled = true;
    showTyping();

    try {
      const res = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Bot-Id': botId
        },
        body: JSON.stringify({
          message,
          history: chatHistory
        })
      });

      const data = await res.json();

      hideTyping();

      if (data.message) {
        chatHistory.push({ role: 'user', content: message });
        chatHistory.push({ role: 'assistant', content: data.message });
        addMessage(data.message, 'assistant');
      } else if (data.error) {
        addMessage('Sorry, something went wrong. Please try again.', 'assistant');
      }
    } catch (e) {
      hideTyping();
      addMessage('Sorry, I could not connect. Please try again.', 'assistant');
    }

    isLoading = false;
    sendBtn.disabled = false;
  }

  // Event listeners
  toggleBtn.addEventListener('click', toggleChat);
  closeBtn.addEventListener('click', toggleChat);
  sendBtn.addEventListener('click', sendMessage);
  inputEl.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
  });

  // Initialize
  loadConfig();
})();
