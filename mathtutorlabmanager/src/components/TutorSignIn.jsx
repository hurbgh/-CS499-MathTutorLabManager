import { useState, useEffect } from "react";
import { tutors } from "../data/mockData";

export default function TutorSignIn({ onClockIn }) {
    const [enteredId, setEnteredId] = useState("");
    const [matchedTutor, setMatchedTutor] = useState(null);
    const [errorMsg, setErrorMsg] = useState("");
    // clock out states
    const [clockOutId, setClockOutId] = useState("");
    const [clockOutMsg, setClockOutMsg] = useState("");
    // tutors currently clocked in
    const [clockedInToday, setClockedInToday] = useState([]);

    async function loadCurrentTutors() {
        try {
            const res = await fetch("/api/tutors/current");
            setClockedInToday(await res.json());
        } catch {
            // keep the old list if the server is unreachable
        }
    }
    useEffect(() => { loadCurrentTutors(); }, []);

    function handleLookup(e) {
        e.preventDefault();
        const match = tutors.find(
            (t) => t.email_id === enteredId
        );//AI disclosure. I needed help from AI for the logic and making sure this works properly
        if (match) {
            setMatchedTutor(match);
            setErrorMsg("");
        } else {
            setMatchedTutor(null);
            setErrorMsg("No tutor found with that ID. Please check for typos.");
        }
    }

    async function handleClockIn() {
        await onClockIn({
            date: new Date().toISOString().slice(0, 10),
            tutor_email_id: matchedTutor.email_id,
            arrival: new Date().toLocaleTimeString()
            //I got help from AI to make the date sign in part, i did not know i can get date using those built in functions
        });
        setEnteredId("");
        setMatchedTutor(null);
        loadCurrentTutors();
    }

    async function handleClockOut(e) {
        e.preventDefault();
        try {
            const res = await fetch("/api/tutors/clock-out", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tutor_email_id: clockOutId.trim() }),
            });
            const data = await res.json();
            if (!res.ok) {
                setClockOutMsg(data.error || "Clock out failed.");
            } else {
                setClockOutMsg(`Clocked out at ${data.departure}. Thanks for today!`);
                setClockOutId("");
                loadCurrentTutors();
            }
        } catch {
            setClockOutMsg("Could not reach the server.");
        }
    }

    return (
        <div className="tutorclockin">
            <h2>Tutor Clock In</h2>
            {!matchedTutor && (
                <form onSubmit={handleLookup}>
                    <label htmlFor="tutor-id">Tutor Email ID</label>
                    <input id="tutor-id" value={enteredId} onChange={(e) =>
                        setEnteredId(e.target.value)} required />
                    <button type="submit">Look Up</button>
                    {errorMsg && <p className="error">{errorMsg}</p>}
                </form>
            )}
            {matchedTutor && (
                <div>
                    <p>Welcome, {matchedTutor.full_name}!</p>
                    <button onClick={handleClockIn}>Clock In</button>
                </div>
            )}

            <h2>Tutor Clock Out</h2>
            <form onSubmit={handleClockOut}>
                <label htmlFor="clockout-id">Tutor Email ID</label>
                <input
                    id="clockout-id"
                    value={clockOutId}
                    onChange={(e) => setClockOutId(e.target.value)}
                    required
                />
                <button type="submit">Clock Out</button>
            </form>
            {clockOutMsg && <p className="error">{clockOutMsg}</p>}

            {/*Tutors clock in status. All tutors can now see if they are clocked in or not, they 
            now have confirmation */}
            <h3>Clocked in right now ({clockedInToday.length})</h3>
            {clockedInToday.length === 0
                ? <p>No tutors are currently clocked in.</p>
                : <ul>
                    {clockedInToday.map((t) => (
                        <li key={t.tutor_email_id}>{t.tutor_email_id} — arrived {t.arrival}</li>
                    ))}
                  </ul>}
        </div>
    )
}