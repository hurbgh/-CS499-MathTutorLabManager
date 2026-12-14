import { useState } from "react"

export default function AdminDashboard({ records, tutorSessions, loading, onDelete }) {
    const [search, setSearch] = useState("")
    const [view, setView] = useState("all")
//I got help from AI for records.map, I asked it about my options and it showed me how to use it, I then used the it to connect with
//my records
    const filtered = records.filter(
        (r) =>
            r.student_email_id.toLowerCase().includes(search.toLowerCase()) ||
            r.class_id.toLowerCase().includes(search.toLowerCase())
    )

    if (loading) return <p>Loading records…</p>;

    return (
        <div className="admin-dashboard">
            <div>
                <button onClick={() => setView("all")}>All</button>
                <button onClick={() => setView("students")}>Students Only</button>
                <button onClick={() => setView("tutors")}>Tutors Only</button>
            </div>
            {view !== "tutors" && (
                <>
                {/**After a lot of deliberation I have decided, I have create, read, and update.
                 * For delete, I shall instead have the admin hashboard delete.
                 * Admin has the highest privelage. So only they can delete records.
                 * I got help from AI setting it up and making sure the deletion works. 
                 * Tutors simply clock in. It is students who are morely likely to absent mindely sign in to the wrong class,
                    so this is a solution
                 */}
                    <label htmlFor="record-search" className="sr-only">Search by student or class</label>
                    <input id="record-search" placeholder="Search by student or class" value={search}
                        onChange={(e) => setSearch(e.target.value)} />
                    <p>Showing {filtered.length} of {records.length} student records</p>
                    <table>
                        <thead>
                            <tr>
                                <th>Date</th><th>Student</th><th>Class</th><th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((r) => (
                                <tr key={r.session_ID}>
                                    <td>{r.date}</td>
                                    <td>{r.student_email_id}</td>
                                    <td>{r.class_id}</td>
                                    <td>
                                        <button onClick={() => onDelete(r.session_ID)}>Delete</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {filtered.length === 0 && <p>No records match your search.</p>}
                </>
            )}
            {view !== "students" && (
                <>
                    <h3>Tutor Sessions</h3>
                    {tutorSessions.length === 0 && <p>No tutors have clocked in yet.</p>}
                    <ul>
                        {tutorSessions.map((t) => (
                            <li key={t.tutor_email_id + t.arrival}>
                                {t.date} — {t.tutor_email_id} arrived at {t.arrival}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    )
}
//AI disclosure, I got help from AI to fix how to parse my tutors because I did not realize I was mapping it wrong.