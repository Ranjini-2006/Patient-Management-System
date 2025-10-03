import React, { useState, useEffect, createContext, useContext } from "react";
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useNavigate } from "react-router-dom";
import Calendar from "./components/Calendar";
import MentorshipChat from "./components/MentorshipChat";

/* ----------------------
   Auth + DB helpers
   ---------------------- */
const AuthContext = createContext();
function useAuth() { return useContext(AuthContext); }

const DB = {
  get(k, fallback = []) { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
};

// seed data if missing
if (!localStorage.getItem("ams_seeded_v2")) {
  DB.set("students", [
    { email: "stu1@uni.edu", name: "Ranjini", dept: "IT", domain: "AI" },
    { email: "stu2@uni.edu", name: "Arun", dept: "CSE", domain: "Cloud" }
  ]);
  DB.set("alumni", [
    { email: "alum1@company.com", name: "Priya", domain: "AI", bio: "ML engineer, 3 yrs" },
    { email: "alum2@company.com", name: "Karthik", domain: "Cloud", bio: "Cloud Eng, 5 yrs" }
  ]);
  DB.set("slotRequests", []); // {id, studentEmail, dates:[], domain, requestedAlumni:[], claimedBy: alumniEmail | null, finalDate: date | null}
  DB.set("mentorship", []); // {id, student, alumni, messages:[]}
  DB.set("placementRequests", []); // alumni -> placement messages
  localStorage.setItem("ams_seeded_v2", "1");
}

/* ----------------------
   AuthProvider
   ---------------------- */
function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("ams_user_v2")); } catch { return null; }
  });
  useEffect(() => { localStorage.setItem("ams_user_v2", JSON.stringify(user)); }, [user]);

  const login = (email, role, name = "") => setUser({ email, role, name });
  const logout = () => setUser(null);

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

/* ----------------------
   UI: header/nav
   ---------------------- */
function TopNav(){
  const { user, logout } = useAuth();
  return (
    <header className="topnav">
      <div className="brand"><Link to="/">AMS</Link></div>
      <nav className="navlinks">
        <Link to="/">Home</Link>
        {user && <Link to="/dashboard">Dashboard</Link>}
        <Link to="/mentorship">Mentorship</Link>
      </nav>
      <div className="nav-right">
        {!user ? <Link className="btn" to="/login">Login</Link> :
          <>
            <div className="userinfo">{user.email} <span className="role">({user.role})</span></div>
            <button className="btn subtle" onClick={logout}>Logout</button>
          </>
        }
      </div>
    </header>
  );
}

/* ----------------------
   Pages: Login / Register
   ---------------------- */
function LoginPage(){
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email,setEmail] = useState("");
  const [role,setRole] = useState("student");
  const submit = (e) => {
    e.preventDefault();
    // get name from DB if exists
    let name = "";
    if (role === "student") {
      const st = DB.get("students").find(s=>s.email===email);
      if (st) name = st.name;
    } else if (role==="alumni") {
      const a = DB.get("alumni").find(x=>x.email===email);
      if (a) name = a.name;
    }
    login(email || `${role}@example.com`, role, name);
    navigate("/dashboard");
  };
  return (
    <div className="page full">
      <TopNav />
      <div className="center-card">
        <h2>Login (UI only)</h2>
        <form className="form" onSubmit={submit}>
          <input placeholder="email" value={email} onChange={e=>setEmail(e.target.value)} />
          <select value={role} onChange={e=>setRole(e.target.value)}>
            <option value="student">Student</option>
            <option value="alumni">Alumni</option>
            <option value="coordinator">Staff Coordinator</option>
            <option value="office">Office Incharge</option>
            <option value="placement">Placement Incharge</option>
          </select>
          <div className="form-row">
            <button className="btn primary" type="submit">Login</button>
            <Link to="/register" className="btn subtle">Register</Link>
          </div>
        </form>
      </div>
    </div>
  );
}

function RegisterPage(){
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email,setEmail]=useState("");
  const [role,setRole]=useState("student");
  const [name,setName]=useState("");
  const submit=(e)=>{
    e.preventDefault();
    // if student or alumni, add to DB mock lists
    if(role==="student"){
      const st = DB.get("students");
      st.push({ email, name, dept: "IT", domain: "AI" });
      DB.set("students", st);
    } else if(role==="alumni"){
      const al = DB.get("alumni");
      al.push({ email, name, domain: "AI", bio:"" });
      DB.set("alumni", al);
    }
    login(email, role, name);
    navigate("/dashboard");
  };
  return (
    <div className="page full">
      <TopNav />
      <div className="center-card">
        <h2>Register (UI-only)</h2>
        <form className="form" onSubmit={submit}>
          <input placeholder="name" value={name} onChange={e=>setName(e.target.value)} />
          <input placeholder="email" value={email} onChange={e=>setEmail(e.target.value)} />
          <select value={role} onChange={e=>setRole(e.target.value)}>
            <option value="student">Student</option>
            <option value="alumni">Alumni</option>
          </select>
          <div className="form-row">
            <button className="btn primary">Register</button>
            <Link to="/" className="btn subtle">Cancel</Link>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ----------------------
   Dashboard Router
   ---------------------- */
function DashboardRouter(){
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" />;
  switch(user.role){
    case "student": return <StudentDashboard />;
    case "alumni": return <AlumniDashboard />;
    case "coordinator": return <CoordinatorDashboard />;
    case "office": return <OfficeDashboard />;
    case "placement": return <PlacementDashboard />;
    default: return <div className="page"><TopNav /><div className="center-card">Unknown role</div></div>;
  }
}

/* ----------------------
   STUDENT: calendar + domain search + request multiple alumni
   - Remove webinar/mentorship lists & attendance
   ---------------------- */
function StudentDashboard(){
  const { user } = useAuth();
  const [domain, setDomain] = useState("");
  const [alumniList, setAlumniList] = useState(DB.get("alumni"));
  const [found, setFound] = useState([]);
  const [selectedAlumni, setSelectedAlumni] = useState([]);
  const [slots, setSlots] = useState(DB.get("slotRequests"));

  useEffect(()=>{ DB.set("slotRequests", slots); }, [slots]);

  function onSearch(){
    const f = alumniList.filter(a => a.domain.toLowerCase().includes(domain.toLowerCase()));
    setFound(f);
  }
  function toggleSelectAlumni(email){
    setSelectedAlumni(s => s.includes(email) ? s.filter(x=>x!==email) : [...s, email]);
  }
  function submitAvailability(dates){
    if(!dates.length) return alert("Pick at least one date.");
    const entry = { id: Date.now(), studentEmail: user.email, dates, domain: domain || "General", requestedAlumni: selectedAlumni.slice(), claimedBy: null, finalDate: null };
    setSlots(s=>[...s, entry]);
    setSelectedAlumni([]);
    alert("Availability requested. Alumni will see and claim on their dashboard.");
  }

  return (
    <div className="page full">
      <TopNav />
      <div className="layout">
        <aside className="panel">
          <h3>Student — {user.email}</h3>
          <p className="muted">Select domain and pick your available dates for this month.</p>

          <label>Domain (for searching alumni)</label>
          <input value={domain} onChange={e=>setDomain(e.target.value)} placeholder="e.g. AI, Cloud" />
          <button className="btn" onClick={onSearch}>Search Alumni</button>

          <h4>Search Results</h4>
          <div className="list">
            {found.length ? found.map(a=>(
              <div key={a.email} className="list-row">
                <div>
                  <div className="muted-strong">{a.name} — {a.domain}</div>
                  <div className="muted">{a.email} • {a.bio}</div>
                </div>
                <label className="checkbox">
                  <input type="checkbox" checked={selectedAlumni.includes(a.email)} onChange={()=>toggleSelectAlumni(a.email)} />
                </label>
              </div>
            )) : <div className="muted">No alumni found — try another domain.</div>}
          </div>

          <h4>Selected Alumni</h4>
          <div className="pill-row">{selectedAlumni.map(s=> <span key={s} className="pill">{s}</span>)}</div>
        </aside>

        <main className="panel">
          <h2>Set availability (Calendar)</h2>
          <Calendar onSubmit={submitAvailability} />
          <hr/>
          <h3>Your Requests</h3>
          <div className="stack">
            {slots.filter(s => s.studentEmail === user.email).map(r=>(
              <div key={r.id} className="card-sm">
                <div><strong>Domain:</strong> {r.domain}</div>
                <div><strong>Dates:</strong> {r.dates.join(", ")}</div>
                <div><strong>Requested Alumni:</strong> {r.requestedAlumni.join(", ") || "Any"}</div>
                <div><strong>Status:</strong> {r.claimedBy ? `Booked by ${r.claimedBy} on ${r.finalDate}` : "Open"}</div>
              </div>
            ))}
            {slots.filter(s => s.studentEmail === user.email).length === 0 && <div className="muted">No availability requests yet.</div>}
          </div>
        </main>
      </div>
    </div>
  );
}

/* ----------------------
   ALUMNI: add domain; see student availabilities and claim slot (first-come-first-serve)
   - Remove placements from alumni UI
   - Alumni can also send a mock email to placement incharge
   ---------------------- */
function AlumniDashboard(){
  const { user } = useAuth();
  const [alumnis, setAlumnis] = useState(DB.get("alumni"));
  const [slots, setSlots] = useState(DB.get("slotRequests"));
  const [myDomain, setMyDomain] = useState(() => {
    const a = DB.get("alumni").find(x=>x.email===user.email); return a ? a.domain : "";
  });

  useEffect(()=>{ DB.set("slotRequests", slots); }, [slots]);
  useEffect(()=>{ DB.set("alumni", alumnis); }, [alumnis]);

  function saveDomain(){
    setAlumnis(prev => {
      const idx = prev.findIndex(x=>x.email===user.email);
      if(idx>=0){ prev[idx].domain = myDomain; return [...prev]; }
      return [...prev, { email: user.email, name: user.name||"Anonymous", domain: myDomain, bio: "" }];
    });
  }

  function claimSlot(slotId, date){
    // check if slot is still open
    setSlots(prev => prev.map(s => {
      if (s.id !== slotId) return s;
      if (s.claimedBy) { alert("Already claimed."); return s; }
      return { ...s, claimedBy: user.email, finalDate: date };
    }));
  }

  function sendPlacementEmail(){
    const reqs = DB.get("placementRequests");
    reqs.push({ id: Date.now(), alumni: user.email, years: 3, message: "Any job opportunities? I have 3 yrs exp." });
    DB.set("placementRequests", reqs);
    alert("Mock email sent to Placement Incharge (saved in Placement module).");
  }

  return (
    <div className="page full">
      <TopNav />
      <div className="layout">
        <aside className="panel">
          <h3>Alumni — {user.email}</h3>
          <label>Your Domain</label>
          <input value={myDomain} onChange={e=>setMyDomain(e.target.value)} placeholder="e.g. AI" />
          <button className="btn" onClick={saveDomain}>Save Domain</button>

          <h4>Actions</h4>
          <button className="btn" onClick={sendPlacementEmail}>Request Placement (Email)</button>
          <div className="muted">Note: placements not shown here. Placement incharge handles requests via Placement module.</div>
        </aside>

        <main className="panel">
          <h2>Student Availability (first-come-first-serve)</h2>
          <div className="stack">
            {slots.filter(s => !s.claimedBy).length === 0 && <div className="muted">No open student slots.</div>}
            {slots.filter(s => !s.claimedBy).map(s => (
              <div key={s.id} className="card-sm">
                <div><strong>Student:</strong> {s.studentEmail}</div>
                <div><strong>Domain:</strong> {s.domain}</div>
                <div><strong>Dates:</strong> {s.dates.join(", ")}</div>
                <div className="row">
                  {s.dates.map(d => (
                    <button key={d} className="btn small" onClick={()=>claimSlot(s.id,d)}>Claim {d}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <hr />
          <h3>Your Claimed Sessions</h3>
          <div className="stack">
            {slots.filter(s => s.claimedBy===user.email).map(s=>(
              <div key={s.id} className="card-sm">
                <div><strong>Student:</strong> {s.studentEmail}</div>
                <div><strong>Date:</strong> {s.finalDate}</div>
              </div>
            ))}
            {slots.filter(s => s.claimedBy===user.email).length===0 && <div className="muted">No sessions claimed.</div>}
          </div>
        </main>
      </div>
    </div>
  );
}

/* ----------------------
   MENTORSHIP: one-to-one chat (student <-> alumni)
   ---------------------- */
function MentorshipPage(){
  const { user } = useAuth();
  if(!user) return <Navigate to="/login" />;
  return (
    <div className="page full">
      <TopNav />
      <div className="center-card wide">
        <h2>Mentorship</h2>
        <MentorshipChat currentUser={user} />
      </div>
    </div>
  );
}

/* ----------------------
   STAFF COORDINATOR: show registrations by department & attendance (mock data)
   ---------------------- */
function CoordinatorDashboard(){
  const students = DB.get("students");
  // show who attended (based on slotRequests claimed)
  const slots = DB.get("slotRequests");
  const attended = slots.filter(s => s.claimedBy).map(s => ({ student: s.studentEmail, alumni: s.claimedBy, date: s.finalDate, domain: s.domain }));
  return (
    <div className="page full">
      <TopNav />
      <div className="layout">
        <aside className="panel">
          <h3>Staff Coordinator</h3>
          <div className="muted">Registrations by Department</div>
          <div className="list">
            {["IT","CSE","ECE"].map(d=>{
              const list = students.filter(s=>s.dept===d);
              return <div key={d} className="card-sm"><strong>{d}</strong><div>{list.map(l=> <div key={l.email}>{l.name} • {l.email}</div>) || <div className="muted">None</div>}</div></div>;
            })}
          </div>
        </aside>
        <main className="panel">
          <h2>Attendance / Completed Sessions</h2>
          <div className="stack">
            {attended.length===0 && <div className="muted">No completed sessions yet</div>}
            {attended.map((a, i)=>(
              <div key={i} className="card-sm">
                <div><strong>Student:</strong> {a.student}</div>
                <div><strong>Alumni:</strong> {a.alumni}</div>
                <div><strong>Date:</strong> {a.date}</div>
                <div><strong>Domain:</strong> {a.domain}</div>
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}

/* ----------------------
   OFFICE: generate PDF report & send certificates (UI-only)
   ---------------------- */
function OfficeDashboard(){
  const slots = DB.get("slotRequests");
  const students = DB.get("students");
  function generateReport(){
    // For UI only, we show a printable view using window.print()
    window.print();
  }
  function sendCertificates(){
    // Mock: we mark entries in DB as 'certificateSent'
    const updated = slots.map(s => ({ ...s, certificateSent: !!s.claimedBy }));
    DB.set("slotRequests", updated);
    alert("Mock: certificates generated and 'sent' to attendees' emails (simulated).");
  }
  return (
    <div className="page full printable-area">
      <TopNav />
      <div className="layout">
        <aside className="panel">
          <h3>Office Incharge</h3>
          <div className="muted">Generate webinar reports & certificates</div>
          <button className="btn primary" onClick={generateReport}>Download Report (Print)</button>
          <button className="btn" onClick={sendCertificates}>Send Certificates (Mock)</button>
        </aside>
        <main className="panel">
          <h2>Webinar Summary (Mock)</h2>
          <div className="stack">
            {slots.length===0 && <div className="muted">No sessions recorded.</div>}
            {slots.map(s=>(
              <div key={s.id} className="card-sm">
                <div><strong>Student:</strong> {s.studentEmail}</div>
                <div><strong>Finalized:</strong> {s.finalDate || 'No'}</div>
                <div><strong>Claimed by:</strong> {s.claimedBy || '—'}</div>
                <div><strong>Certificates Sent:</strong> {s.certificateSent ? 'Yes' : 'No'}</div>
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}

/* ----------------------
   PLACEMENT: alumni send request -> placement incharge reply via mock email
   ---------------------- */
function PlacementDashboard(){
  const [requests, setRequests] = useState(DB.get("placementRequests"));
  const [responses, setResponses] = useState(DB.get("placementResponses") || []);
  useEffect(()=>{ DB.set("placementResponses", responses); }, [responses]);

  // ability to reply to a particular request
  function replyTo(reqId, replyText){
    const r = { id: Date.now(), reqId, reply: replyText, date: new Date().toLocaleString() };
    setResponses(prev => [...prev, r]);
    alert("Reply sent (mock).");
  }

  return (
    <div className="page full">
      <TopNav />
      <div className="layout">
        <aside className="panel">
          <h3>Placement Incharge</h3>
          <div className="muted">Incoming alumni placement requests</div>
        </aside>
        <main className="panel">
          <h2>Requests</h2>
          <div className="stack">
            {requests.length===0 && <div className="muted">No placement requests.</div>}
            {requests.map(r=>(
              <div key={r.id} className="card-sm">
                <div><strong>Alumni:</strong> {r.alumni}</div>
                <div><strong>Years:</strong> {r.years || "—"}</div>
                <div><strong>Message:</strong> {r.message}</div>
                <div className="row">
                  <button className="btn small" onClick={()=>replyTo(r.id, "We have openings; sending details via mail.")}>Reply: Have jobs</button>
                  <button className="btn small" onClick={()=>replyTo(r.id, "No current openings; we will notify you.")}>Reply: Not now</button>
                </div>
              </div>
            ))}
          </div>

          <h3>Sent Replies</h3>
          <div className="stack">
            {responses.length===0 && <div className="muted">No replies yet.</div>}
            {responses.map(s=> <div key={s.id} className="card-sm"><div>{s.reply}</div><div className="muted">{s.date}</div></div>)}
          </div>
        </main>
      </div>
    </div>
  );
}

/* ----------------------
   Home + NotFound
   ---------------------- */
function Home(){
  return (
    <div className="page full">
      <TopNav />
      <div className="center-card wide">
        <h1>Alumni Management System — UI Prototype</h1>
        <p className="muted">Student availability calendar, alumni booking (first-come-first-serve), mentorship chat, coordinator/office/placement flows — UI only, mock persistence using localStorage.</p>
        <div className="row">
          <Link className="btn primary" to="/login">Login</Link>
          <Link className="btn" to="/register">Register</Link>
          <Link className="btn" to="/mentorship">Mentorship</Link>
        </div>
      </div>
    </div>
  );
}
function NotFound(){ return <div className="page full"><TopNav /><div className="center-card">Page not found</div></div>; }

/* ----------------------
   App root
   ---------------------- */
export default function App(){
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/dashboard" element={<DashboardRouter />} />
          <Route path="/mentorship" element={<MentorshipPage />} />
          <Route path="/reports" element={<OfficeDashboard />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}
