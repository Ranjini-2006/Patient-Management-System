import React, { useState, useEffect } from "react";

export default function MentorshipChat({ currentUser }) {
  // basic single-conversation chat stored in localStorage
  const [messages, setMessages] = useState(() => {
    try { return JSON.parse(localStorage.getItem("mentorshipChat")) || []; } catch { return []; }
  });
  const [text, setText] = useState("");

  useEffect(() => {
    localStorage.setItem("mentorshipChat", JSON.stringify(messages));
  }, [messages]);

  function send() {
    if (!text.trim()) return;
    const m = { id: Date.now(), from: currentUser?.email || "anon", text: text.trim(), at: new Date().toLocaleString() };
    setMessages(prev => [...prev, m]);
    setText("");
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ minHeight: 200, padding: 8, border: "1px solid #eef2f7", borderRadius: 8, overflow: "auto" }}>
        {messages.length === 0 && <div style={{ color: "#6b7280" }}>No messages yet</div>}
        {messages.map(m => (
          <div key={m.id} style={{ marginBottom: 8 }}>
            <div style={{ fontSize: 12, color: "#6b7280" }}>{m.from} • {m.at}</div>
            <div style={{ padding: "8px 10px", background: m.from === (currentUser?.email) ? "#7c3aed" : "#f1f5f9", color: m.from === (currentUser?.email) ? "white" : "black", borderRadius: 8, display: "inline-block" }}>
              {m.text}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <input value={text} onChange={e => setText(e.target.value)} style={{ flex: 1, padding: 8, borderRadius: 8, border: "1px solid #e6eef6" }} placeholder="Type a message..." />
        <button className="btn" onClick={send} type="button">Send</button>
      </div>
    </div>
  );
}
