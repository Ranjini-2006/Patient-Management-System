import React, { useState } from "react";

export default function Calendar({ onSubmit }) {
  const [dates, setDates] = useState([]);
  const [input, setInput] = useState("");

  function addDate() {
    if (!input) return;
    if (dates.includes(input)) return setInput("");
    setDates(prev => [...prev, input]);
    setInput("");
  }

  function handleSubmit() {
    if (dates.length === 0) {
      alert("Pick at least one date");
      return;
    }
    onSubmit(dates);
    setDates([]);
  }

  return (
    <div className="calendar-box">
      <h4>Pick Dates</h4>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
        <input type="date" value={input} onChange={e => setInput(e.target.value)} />
        <button className="btn small" onClick={addDate} type="button">Add</button>
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
        {dates.map(d => <span key={d} style={{ padding: "6px 10px", background:"#eef2ff", borderRadius:999 }}>{d}</span>)}
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn primary" onClick={handleSubmit} type="button">Submit Availability</button>
        <button className="btn" onClick={() => { setDates([]); setInput(""); }} type="button">Clear</button>
      </div>
    </div>
  );
}
