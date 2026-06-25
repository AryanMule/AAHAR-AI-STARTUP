import React, { useState, useEffect, useRef } from "react";
import { getAuthHeaders, getCurrentUser } from "../authLogic.js";
import "./Chatbot.css";

const MAX_HISTORY = 10;

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: "init",
      role: "bot",
      text: "Hello! I'm your AAHAR.AI Personal Advisor. Ask me anything about food safety, ingredients, or your health profile!",
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showDot, setShowDot] = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setShowDot(false);
      if (inputRef.current) {
        inputRef.current.focus();
      }
    }
  }, [isOpen, messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const toggleChatbot = () => {
    setIsOpen(!isOpen);
  };

  const formatChatMarkdown = (text) => {
    if (!text) return "";
    
    // Escape HTML tags to prevent XSS
    let escaped = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
      
    // Bold: **text**
    escaped = escaped.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    
    // Italic: *text*
    escaped = escaped.replace(/\*(.*?)\*/g, "<em>$1</em>");
    
    // Inline code: `code`
    escaped = escaped.replace(/`([^`]+)`/g, "<code>$1</code>");
    
    // Line breaks
    escaped = escaped.replace(/\n/g, "<br>");
    
    // Alert styling for warning icons
    escaped = escaped.replace(/🚨/g, '<span class="chat-alert danger">🚨</span>');
    escaped = escaped.replace(/⚠️/g, '<span class="chat-alert warning">⚠️</span>');
    escaped = escaped.replace(/✅/g, '<span class="chat-alert safe">✅</span>');

    return escaped;
  };

  const handleSend = async (textToSend) => {
    const message = textToSend.trim();
    if (!message) return;

    // Clear input if sending from form input
    if (textToSend === inputValue) {
      setInputValue("");
    }

    // Append User Message
    const userMsgId = "user_" + Date.now();
    setMessages((prev) => [...prev, { id: userMsgId, role: "user", text: message }]);
    setIsTyping(true);

    try {
      // Format chat history
      const formattedHistory = messages
        .filter((m) => m.id !== "init")
        .slice(-MAX_HISTORY * 2)
        .map((m) => ({
          role: m.role === "bot" ? "assistant" : "user",
          content: m.text,
        }));

      // Call API
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          message: message,
          history: formattedHistory,
        }),
      });

      setIsTyping(false);
      const result = await response.json();

      if (!response.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: "bot_err_" + Date.now(),
            role: "bot",
            text: `⚠️ Error: ${result.error || "Failed to get answer"}`,
          },
        ]);
        return;
      }

      // Append Bot Response
      setMessages((prev) => [
        ...prev,
        { id: "bot_" + Date.now(), role: "bot", text: result.response },
      ]);

      if (!isOpen) {
        setShowDot(true); // Alert user if window is closed
      }
    } catch (err) {
      setIsTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          id: "bot_err_" + Date.now(),
          role: "bot",
          text: "⚠️ Connection error: Failed to reach the server.",
        },
      ]);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleSend(inputValue);
  };

  const handleSuggestionClick = (text) => {
    handleSend(text);
  };

  const currentUser = getCurrentUser();
  if (!currentUser) return null; // Only show if logged in

  return (
    <div className="chatbot-container" id="chatbot-container">
      {/* Floating Trigger Button */}
      <button
        type="button"
        className="chatbot-trigger"
        id="chatbot-trigger"
        onClick={toggleChatbot}
      >
        <img
      src="/assets/icons/chatbot.png"
      alt="AAHAR-AI Assistant"
      className="chatbot-trigger-icon"
    />
        {showDot && (
          <span className="chatbot-notification-dot" id="chatbot-dot" />
        )}
      </button>

      {/* Chat Window */}
      <div className={`chatbot-window ${isOpen ? "open" : ""}`} id="chatbot-window" style={{ display: isOpen ? "flex" : "none" }}>
        {/* Header */}
        <div className="chatbot-header">
          <div className="chatbot-header-info">
            <span className="chatbot-avatar">🤖</span>
            <div>
              <h4>AAHAR.AI Personal Advisor</h4>
              <span className="chatbot-status">Online</span>
            </div>
          </div>
          <button type="button" className="chatbot-close" onClick={toggleChatbot}>
            ✕
          </button>
        </div>

        {/* Messages */}
        <div className="chatbot-messages" id="chatbot-messages">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`chat-message ${m.role}`}
              dangerouslySetInnerHTML={{ __html: formatChatMarkdown(m.text) }}
            />
          ))}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="chat-message bot typing">
              <div className="typing-indicator">
                <span />
                <span />
                <span />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Suggestion Chips */}
        <div className="chatbot-suggestions" id="chatbot-suggestions">
          <button
            type="button"
            className="chat-suggestion-chip"
            onClick={() => handleSuggestionClick("Is wheat safe for me?")}
          >
            🌾 Is wheat safe?
          </button>
          <button
            type="button"
            className="chat-suggestion-chip"
            onClick={() => handleSuggestionClick("Check my last scan")}
          >
            📋 Check last scan
          </button>
          <button
            type="button"
            className="chat-suggestion-chip"
            onClick={() => handleSuggestionClick("Explain my dairy risk")}
          >
            🥛 Dairy risk?
          </button>
        </div>

        {/* Input Form */}
        <form className="chatbot-input-area" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type="text"
            id="chatbot-input"
            placeholder="Type a message..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            autoComplete="off"
          />
          <button type="submit" className="chatbot-send-btn">
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
