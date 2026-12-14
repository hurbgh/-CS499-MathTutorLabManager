import { students, classes } from "../data/mockData";
import { useState, useEffect } from "react";

export default function StudentSignIn({ onSignIn }) {
    //state first, zone 1
    const [enteredId, setEnteredID] = useState("");
    const [enteredName, setEnteredName] = useState("");
    const [matchedStudent, setMatchedStudent] = useState(null);
    const [errorMsg, setErrorMsg] = useState("");
    const [classSearch, setClassSearch] = useState("");
    const [selectedClass, setSelectedClass] = useState(null);
    //Sign out states
    const [signOutId, setSignOutId] = useState("");
    const [signOutMsg, setSignOutMsg] = useState("");
    //Currently signed-in students (live list)
    const [signedInToday, setSignedInToday] = useState([]);

    async function loadCurrentStudents() {
        try {
            const res = await fetch("/api/sessions/current");
            setSignedInToday(await res.json());
        } catch {
            // keep the old list if the server is unreachable
        }
    }
    useEffect(() => { loadCurrentStudents(); }, []);

    function handleLookup(e) {
        e.preventDefault();
        const match = students.find(
            (s) => s.email_id === enteredId && s.full_name === enteredName
        );//AI disclosure. I needed help from AI for the logic and making sure this works properly, also
        //because the bugs are way worse, I made several typos that led to this code rendiring but not working, I needed
        //its help to find hidden typos that secretly broke this
        if (match) {
            setMatchedStudent(match);
            setErrorMsg("");
        } else {
            setMatchedStudent(null);
            setErrorMsg("No student found with that ID and name. Please check for typos.");
        }
    }

    async function handleConfirm() {
        if (!selectedClass) return;
        await onSignIn({
            date: new Date().toISOString().slice(0, 10),
            student_email_id: matchedStudent.email_id,
            class_id: selectedClass.class_id,
            //I got help from AI to make the date sign in part, i did not know i can get date using those built in functions
        });
        setEnteredID(""); setEnteredName(""); setMatchedStudent(null);
        setSelectedClass(null); setClassSearch("");
        loadCurrentStudents(); // refresh the who-is-here list
    }

    async function handleSignOut(e) {
        e.preventDefault();
        try {
            const res = await fetch("/api/sessions/signout", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ student_email_id: signOutId.trim() }),
            });
            const data = await res.json();
            if (!res.ok) {
                setSignOutMsg(data.error || "Sign out failed.");
            } else {
                setSignOutMsg(`Signed out at ${data.departure}. See you next time!`);
                setSignOutId("");
                loadCurrentStudents(); // student leaves the who-is-here list
            }
        } catch {
            setSignOutMsg("Could not reach the server.");
        }
    }

    //jsx three stages shown conditionally, zone 2
    return (
        <div>
            <h2>Student Sign In</h2>
            {!matchedStudent && (
                <form onSubmit={handleLookup}>
                    <label htmlFor="student-id">Student Email ID</label>
                    <input id="student-id" value={enteredId} onChange={(e) =>
                        setEnteredID(e.target.value)} required />
                    <label htmlFor="student-name">Full Name</label>
                    <input id="student-name" value={enteredName} onChange={(e) => setEnteredName(e.target.value)} required />
                    <button type="submit">Look Up</button>
                    {errorMsg && <p className="error">{errorMsg}</p>}
                </form>
            )}
            {matchedStudent && !selectedClass && (
                <div>
                    <p>Welcome, {matchedStudent.full_name}! Which class are you here for?</p>
                    <label htmlFor="class-search" className="sr-only">Search classes</label>
                    <input id="class-search" placeholder="Search classes..." value={classSearch}
                        onChange={(e) => setClassSearch(e.target.value)} />
                    <ul>
                        {classes
                            .filter((c) =>
                                c.class_name.toLowerCase().includes(classSearch.toLowerCase()) ||
                                c.class_id.toLowerCase().includes(classSearch.toLowerCase()))
                            .map((c) => (
                                <li key={c.class_id}>
                                    <button onClick={() => setSelectedClass(c)}>
                                        {c.class_id}-{c.class_name}
                                    </button>
                                </li>
                            ))}
                    </ul>
                </div>
            )}
            {matchedStudent && selectedClass && (
                <div>
                    <p>{matchedStudent.full_name}-{selectedClass.class_id}({selectedClass.class_name})</p>
                    <button onClick={handleConfirm}>Confirm Sign In</button>
                    <button onClick={() => setSelectedClass(null)}>Pick a different class</button></div>)}

            {/*Sign out students, I disclose help from AI, I originally stored todays date, turns out its not needed
            The query can get the current date */}
            <h2>Student Sign Out</h2>
            <form onSubmit={handleSignOut}>
                <label htmlFor="signout-id">Student Email ID</label>
                <input
                    id="signout-id"
                    value={signOutId}
                    onChange={(e) => setSignOutId(e.target.value)}
                    required
                />
                <button type="submit">Sign Out</button>
            </form>
            {signOutMsg && <p className="error">{signOutMsg}</p>}

            {/*New feature: You can now see if sign in was successful. If student wants to see if the sign in was succesful
            it just takes a glance. */}
            <h3>Signed in right now ({signedInToday.length})</h3>
            {signedInToday.length === 0
                ? <p>No students are currently signed in.</p>
                : <ul>
                    {signedInToday.map((s) => (
                        <li key={s.session_id}>{s.student_email_id} — {s.class_id}</li>
                    ))}
                  </ul>}
        </div>
    )
}