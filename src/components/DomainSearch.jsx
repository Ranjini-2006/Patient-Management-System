import React, { useState } from "react";

const allAlumni = [
  { name: "Arjun Mehta", domain: "Cloud Security" },
  { name: "Priya Iyer", domain: "AI & ML" },
  { name: "Rahul Singh", domain: "Web Development" },
  { name: "Sneha Reddy", domain: "Cybersecurity" },
  { name: "Vikram Kumar", domain: "Data Science" }
];

export default function DomainSearch() {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);

  function handleSearch() {
    const res = allAlumni.filter(a =>
      a.domain.toLowerCase().includes(search.toLowerCase())
    );
    setResults(res);
  }

  return (
    <div className="card domain-card">
      <h3>🔎 Search Alumni by Domain</h3>
      <div className="search-box">
        <input
          type="text"
          placeholder="Enter domain (e.g. Cloud, AI, Cybersecurity)"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <button className="btn primary" onClick={handleSearch}>Search</button>
      </div>
      <ul className="result-list">
        {results.length === 0 ? (
          <p style={{ color: "#555" }}>No results yet</p>
        ) : (
          results.map((a, idx) => (
            <li key={idx} className="result-item">
              <span className="alumni-name">{a.name}</span>
              <span className="alumni-domain">({a.domain})</span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
