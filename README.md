# -CS499-MathTutorLabManager
## Milestone 4
This is a tutoring service manager for a mathematics tutoring lab. Students sign in when they arrive for tutoring and pick the course they came for help with, tutors clock in and out of their shifts so their work hours get recorded, and professors/admins can view all the attendance records, filter them, and search by student or class. I originally made this exact project in my databases course as a Python command line app with the same PostgreSQL database, so this is that same system rebuilt as a real website (React + Express + PostgreSQL) with a proper GUI.

It solves the problem of paper sign-in sheets: bad handwriting, forgotten signatures, people signing for friends who were not there, and professors having to dig through stacks of sheets to see if a student came to tutoring.

![Student sign in page](newImages\Screenshot_13-12-2026_203432_localhost.jpeg)
![Tutor Clock in page](newImages\Screenshot_13-12-2026_203619_localhost.jpeg)
![Admin dashboard](newImages\Screenshot_13-12-2026_203648_localhost.jpeg)


## Technologies Used

- Frontend: React, Vite, React Router
- Backend: Node.js, Express
- Database: PostgreSQL (pg library with connection pooling)
- Other: cors, dotenv
- Testing: Vitest, Supertest

## Features

- Student sign in: student types their email ID and full name, gets verified against the roster, then searches and picks the course they came for, then confirms. (3 stages like my original CLI app.)
- Student sign out: student types their email ID, the server stamps the departure time on today's open session.
- Duplicate sign in prevention: if the student is already signed in today the server rejects it with a 409 "already signed in" error. I found out the hard way this was needed, see known issues.
- Tutor clock in and clock out: tutor clock in with their email ID, clock out stamps the departure time on today's shift.
- Signed in right now lists: the student page shows which students are currently signed in, and the tutor page shows which tutors are clocked in right now. When someone signs out they disappear from the list. This way everyone gets confirmation their sign in actually worked with just a glance.
- Admin dashboard: view all student session records and tutor attendance, filter to students only / tutors only / all, search student records by student email ID or class ID, and delete session records.
- Full CRUD on session attendance: create (sign in), read (dashboard and current lists), update (sign out sets departure), delete (admin delete button).

## Setup and Run Instructions

Prerequisites: Node.js, npm, and PostgreSQL installed and running.

1. Create the database. Download and follow the instructions in "making the database.docx" from https://github.com/hurbgh/TutorLab-Management-System. It is the database I made in my previous databases course, same tables as listed in the Database Overview below.
2. In a terminal in server/, run:
   ```
   npm install
   ```
3. Make a server/.env file (see server/.env.example for the variable names, never commit the real .env):
   ```
   PGHOST=localhost
   PGPORT=5432
   PGDATABASE=your_database_name
   PGUSER=your_postgres_user
   PGPASSWORD=your_postgres_password
   ```
4. Start the API server (from server/):
   ```
   npm start
   ```
   The API runs at http://localhost:3001.
5. Open a second terminal in the root folder:
   ```
   npm install
   npm run dev
   ```
6. Open the localhost URL that Vite prints (for example http://localhost:5173).

## API Documentation

| Method | Path | Purpose | Example request / response |
|---|---|---|---|
| GET | /api/sessions | All student session records, newest first | Response: `[{"session_ID": 63, "date": "2026-12-13", "student_email_id": "jd123", "arrival": "18:57:59", "departure": null, "class_id": "MATH-324", "tutor_email_id": null}]` |
| POST | /api/sessions | New student sign in | Body: `{"student_email_id": "jd123", "class_id": "MATH-221"}` → 201 with created row. Missing student or class ID → 400. Already signed in today → 409. |
| PATCH | /api/sessions/signout | Sign a student out (stamps departure on today's open session) | Body: `{"student_email_id": "jd123"}` → 200 with updated row. No open session today → 404. |
| PATCH | /api/sessions/:id | Update a session record (departure or class) | Body: `{"departure": "20:15:00"}` → 200. Unknown ID → 404. |
| DELETE | /api/sessions/:id | Delete a session record | 204 on success. Unknown ID → 404. |
| GET | /api/sessions/current | Students signed in right now (today, no departure yet) | Response: array of open sessions |
| POST | /api/tutors/clock-in | Tutor clock in for today | Body: `{"tutor_email_id": "ab995"}` → 201. Missing ID → 400. |
| PATCH | /api/tutors/clock-out | Tutor clock out (stamps departure on today's open shift) | Body: `{"tutor_email_id": "ab995"}` → 200. No open shift today → 404. |
| GET | /api/tutors/attendance | All tutor attendance records | Response: array of tutor attendance rows |
| GET | /api/tutors/current | Tutors clocked in right now | Response: array of open shifts |

## Database Overview

| Table | Purpose | Key columns |
|---|---|---|
| student | Student records | student_email_id (PK), full_name, athlete |
| tutor | Tutor profiles | tutor_email_id (PK), full_name, phone_number |
| classes | Available courses | class_id (PK), class_name |
| enrollment | Student class enrollments | class_id (FK), section, semester, student_email_id (FK), professor |
| session_attendance | Student tutoring visits | session_id (PK), date, student_email_id (FK), arrival, departure, class_id (FK), tutor_email_id (FK) |
| tutor_attendance | Tutor shift clock ins | id (PK), date, arrival, departure, tutor_email_id (FK), unique per (date, tutor) |

Relationships: session_attendance references student, classes and tutor. enrollment references student and classes. tutor_attendance references tutor.

A session record starts with arrival filled and departure NULL. That NULL departure is what the "signed in right now" list and the sign out query both key off of: departure IS NULL and date = CURRENT_DATE means the student is still here. This is the same design I used in the Python version.

All database operations use parameterized queries ($1, $2...) so SQL injection is not possible, and the sign in date/time come from the database itself (CURRENT_DATE / CURRENT_TIME) instead of the frontend, which is more reliable (see known issues for the bug that taught me this).

## Testing
![Test Success](newImages/testSuccess.png)
As we can see. Tests ran successfully.

### Automated tests

The API has 8 automated tests (Vitest + Supertest) that run against a separate test database called tutorlab_test, never the real one. There is a safety guard in the test setup that refuses to run on any other database (it saved my real data once when the config file was misnamed).

1. Create a database tutorlab_test with the same tables as the main database (same CREATE TABLE statements).
2. Run from the server/ folder:
   ```
   npm test
   ```

Covered: each main route's success and error cases (200, 201, 400, 404, 409), blank input saving nothing, the duplicate sign in rule, and checking rows directly in the database to prove writes really saved.

### Manual test plan

| # | Workflow | Steps | Expected result | Result |
|---|---|---|---|---|
| 1 | Student signs in | Enter jd123 / John Doe, Look Up, pick a course, Confirm | Record saved, student appears in "Signed in right now" list | Pass |
| 2 | Duplicate sign in blocked | Sign same student in again | Red error: "This student is already signed in today", no second row | Pass |
| 3 | Student signs out | Enter student ID on Sign Out form | Departure time message, student leaves the current list | Pass |
| 4 | Double sign out blocked | Sign out same student again | Error: "No open session found for this student today" | Pass |
| 5 | Tutor clocks in | Enter tutor ID, Clock In | Tutor appears in "Clocked in right now" list | Pass |
| 6 | Tutor clocks out | Enter tutor ID on Clock Out form | Departure saved, tutor leaves the list | Pass |
| 7 | Persistence | Refresh browser | All records still there, data comes from PostgreSQL | Pass |
| 8 | Admin search | Type a student ID or class ID | Table narrows to matching records, nonsense search shows "No records match" | Pass |
| 9 | Admin filter | Click Students Only / Tutors Only / All | Only the chosen section shows | Pass |
| 10 | Admin delete | Click Delete on a row | Row disappears and stays gone after refresh | Pass |

## Security Practices

- Parameterized queries everywhere, no string-built SQL
- Server side validation on every write route, never trusting the frontend alone
- Database credentials in .env which is gitignored, .env.example shows the variable names without real values
- CORS limited to my frontend origin instead of allowing everything
- Error responses are generic messages, stack traces only print in the server console
- No user accounts/passwords stored in this version, see known issues

## Known Issues and Future Improvements

- Student/tutor lookup on the sign in screens checks against the roster data in the frontend instead of querying the student and tutor tables through the API. Moving that check server side is my top future improvement.
- The admin dashboard has no username/password login yet. Adding authentication with bcrypt hashed passwords is planned but I ran out of time and decided a working app without it was better than a half broken login.
- Fun bug story: the frontend originally sent the date using toISOString() which is UTC. In my timezone that meant evening sign ins got stored as TOMORROW's date, so sign out (which compares against the database's CURRENT_DATE) could not find the session and the duplicate check let double sign ins through. Fixed by having the database stamp CURRENT_DATE itself and never trusting the client date, and I deleted the bad rows with the admin delete feature. Lesson learned: the database, not the browser, decides what today is.
- The GitHub Pages prototype does not work because the PostgreSQL database only runs locally.

## AI Use Statement

I used Google Gemini while translating my Python CLI project into React and Express. I wrote the SQL myself from my previous database course, and used AI for fixing syntax errors and hidden typos that made code render but not work, understanding Express and pg syntax when my queries failed, learning JavaScript date functions I did not know existed, and explaining React concepts that did not click for me from the slides. I have put AI disclosure comments in the code where it helped. What I learned: AI is very good at finding small mechanical mistakes and explaining why something failed, but pasting its code wholesale caused my worst bugs (duplicate route definitions, a stray backtick that swallowed a whole function, and the UTC date bug). The parts I understand best are the ones I fought through myself: the SQL WHERE clauses, the REST route design, and the database relationships. I got its help me in making the table in this markdown document. The grammer is better and spelling too because I wrote this first in microsoft word, and then with help of AI translated the table over into markdown without looking broken.

## Live URL

Prototype (frontend only, does not work without the local database): https://hurbgh.github.io/-CS499-MathTutorLabManager/

The full application runs locally by following the setup instructions above.

## Milestone 3
Live prototype: https://hurbgh.github.io/-CS499-MathTutorLabManager/
Note: It does not work because my database is not uploaded with it.

AI disclosure: Because this is was new to me, and surpringly harder. I got help from Google Gemini with writing my translation of python to REACT for doing the CRUD with the database. I wrote code and got help with syntax and structuring and spelling errors that prevented my queries from running

Setup:
To set up database download and follow the instructions in the making the database.docx from https://github.com/hurbgh/TutorLab-Management-System.

Fontend:
Made with React, Vite and React Router. It provides navigation across Home, Student Sign-In, Tutor Sign-In, and Admin Dashboard views. App.jsx uses the fetch inside useEffect and action handlers to load session and tutor attendance records, submit new student sign-ins and tutor clock-ins, update sessions, and delete session records.

Backend:
Made with Node.js and Expres on port 3001, using cors for cross-origin requests, dotenv and pg for PostgreSQL connection pooling, and parameterized queries for database operations.

To make this in your own computer:
1. Follow the instructions in the word document called making the database.docx from https://github.com/hurbgh/TutorLab-Management-System. Because it uses the database I made from a previous course.
2. Then open a terminal in server/ and install dependencies:
bash npm install

make a server/.env file with:
PGHOST=localhost
PGPORT=5432
PGDATABASE=your_database_name
PGUSER=your_postgres_user
PGPASSWORD=your_postgres_password

Then start the API server:
npm start

Open a terminal in the rot folder and run:
npm install

Then run the vite development server:
npm run dev

REST API endpoints:
GET /api/sessions — Returns all student session attendance records ordered by most recent session.

POST /api/sessions — Inserts a new student sign-in record into session_attendance and returns the created row.

PATCH /api/sessions/:id — Updates fields on an existing session.

DELETE /api/sessions/:id — Deletes a session record from session_attendance by session_id.

POST /api/tutors/clock-in — Inserts or updates a tutor clock-in record in tutor_attendance.

GET /api/tutors/attendance — Returns tutor attendance records from tutor_attendance.

Database Tables:
student: Stores student records (student_email_id, full_name, athlete)
tutor: Stores tutor profiles (tutor_email_id, full_name, phone_number)
classes: Stores available math courses (class_id, class_name)
enrollment: Tracks student class enrollments (class_id, section, semester, student_email_id, professor)
session_attendance: Stores student tutoring visits (session_id, date, student_email_id, arrival, departure, class_id, tutor_email_id)
tutor_attendance: Stores tutor shift clock-ins and attendance (date, arrival, departure, tutor_email_id)

## Milestone 2
Live prototype: https://hurbgh.github.io/-CS499-MathTutorLabManager/

CSS for website written with help from AI

Install instructions:
1. npm install
2. npm run dev
3. visit localhost link

Tests:
If you want to verify the site works, look at the admin dashboard first. Note that there is no recent data in it.

To test student sign in:
1. jd123 for email id, and John Doe for name
2. Select any course.
3. Confirm
4. See admin dashboard for new data

To test Tutor Clock in:
1. Type tutor emai id, ab995
2. Clock in
3. See admin dashboard tutor section, it should now show a tutor is present

To test Admin Dashboard simply search up a student email id or a course id.

### Component Overview
- Navbar:
Allows the user to select where they want to go from a home menu, either student,tutor, or admin. Or back to home.
- Home
Welcome screen to fall back to. I added it back because I realized it better and easier to have a test screen that welcomes users and from which I can attach or add things to if need be easily and makes navigation easier.
- Student Sign In
It has three stages. First stage is to verify student email id and full name. Once it is verified, it then goes to the next stages where it takes in the class they are here for, then it gives them the done screen which is the third and final stage. This gets added to the record of student sessions.
- Tutor Sign In
This is quite simple. A tutor simply inputs their email id, and then selects the button confirming they want to clock in. They get added to the records of tutors currently available today.
- Admin Dashboard
I do not know how to implement the username and password. So for now I just have the basic goal it is meant to do, see records. When selected the user can view records, and filter student records by student email id, or class id. They can also see tutoring record of tutors that came today.
- Mock Data
The data comes from my prvious database course. This is the data in the database I had for the course. I decided to use some of it for the mock data to test it out and get this prototype. It has 4 arrays: students, tutors, classes, and session attendance. Students is records of students, same with tutors, and courses. Session attendance on the other hand is a record of sessions in which students came and left on what time in what specifc dates to tutoring to get help with a specific course from which specific tutor. 
## Title: Math TutorLab Manager
The application I plan on building is a tutoring service manager that manages and records tutoring services for mathematics. In which math tutors help students struggling with mathematics, and professors can see if a student does go to tutoring or not for help, and math tutors can have their sessions of tutoring tracked so that they can get paid. The application works as a record keeper, makes sure students coming for tutoring can sign in, tutors can have the evidence they came signed, and professors can easily access this website by secure log in and see if tutors are tutoring or not, and if students in their class who struggle came in or not. It solves the problem of making record keeping digitized and clear of spelling errors and writing errors, preventing tutors from forgetting to sign and from signing the name of a friend who was not there, and allows professors to easily know who came or not without needing to pass around a sheet of paper which can easily become lost.

People would use this because it will be far more convenient and error resistant. The first problem is solves is preventing errors. People's hand writing can be terrible even if they remember to write to record their arrival. Also remembering course name and course number can be hard, so a feature to select it from searching it up can help. For tutors, it can help them easily sign up by typing their name, and ID. It makes it easy, also the computer running the website will occasionally send a ping sound to remind them to sign up. For professors it is more convenient to search up a student they are concerned about by their name or ID to see if they have been coming to turoing or not, instead of getting the several tutoring sheets and trying to read people's handwriting. As for what users will be able to do with it. The tutors can sign in to record their presence using name and ID. The students can have their presence recorded by clicking student sign in and then inputting their name and ID until it matches, then selecting a course name and its id that they came for hlp for by searching, and specifying whether or not they are an athlete. The professors using the admin login feature can see whther tutors and students are coming, and search up a student or tutor by their name or id to see their records and modify search to specific dates.

## Target Users
My target users are three types of users. One of them are mathematics tutors. They are students who are so good at mathematics the math department hired them to tutor students struggling with math. They want to easily and seemlessly get their presence recorded, and get paid with ease. Another are students. People struggling with mathematics who came to math tutoring to get help. They just want to easily get that they came and which course they came to get help with recorded easily. Lastly, the final user is professors, they want to see whether tutors are coming or not to get paid, and whether students they are concerned about are coming or not.

## Core Features
- Error detection when signing in and prevention: Both tutors and students, when signing in, can have errors detected if they type their name or ID wrong. It will list whether they meant this student full name with this ID. Making it clear which person they are.
- Course search up: When students sign in, instead of having to remember the exact course number, they can search up the course by its name. The student can also select a + button to let the application know they are coming not just for one course but for more than one.
- Reminder to sign in: Every approximately 30 minutes. The application will send out a sound, a bell sound. Not too distracting. With a pop up saying remember to sign in if you are a student to let professors know you go to tutoring, and tutors to get your work hours recorded.
- Easy search for professors: If professors want to know if a student is going to tutoring or not they can search up a student. Select them and see all records of them coming to tutoring. If they want to only see the records related to the student coming in a specific semester for their course, they can select search filters to filter it to what they are specifically looking for. 
- Doing data analysis: The data is stored in a database. Data analysis can be done with the data accumulated of students signing in.

## Project scope
Because I literally made this exac project! But in python! That is why the project is in scope. I am just fixing the user interface and making it have an actual GUI for once! The functionality I consider essential is signing in for tutors and students, and being able to verify that students and tutors came to turoing as a professor by being the only user able to access the records as an admin. The bell feature and the data analysis feature are optional, because the concern is error prevention by making it easier to search up the course and the student you are by name and selecting the one with the right name or id, and digitizing the records. I anticipate making sure the login and search feature works, and it is reliaby able to detect if a tutor or student mistyped their id or name, it will be able to pull up a screen fincing matches and asking to select the correct one. Making that work will be difficult, I anticipate that. But the best news is I did this already. In a previous course! In my databases course I made this exact thing but as a command line interface instead of a proper graphical user interface. All I need to do is translate it to react with the same database, make some additional enhancements, and im done.

## Basic sketch
![Main Menu screen](viber_image_2026-10-18_21-38-08-486.jpg)
![Tutor login Screen](viber_image_2026-10-18_21-38-08-512.jpg)
![Tutor Login Error Correction](viber_image_2026-10-18_21-38-08-507.jpg)
![Student login personal info](viber_image_2026-10-18_21-38-08-503.jpg)
![Student Login course info](viber_image_2026-10-18_21-38-08-496.jpg)
![Student login Course Error Correction](viber_image_2026-10-18_21-38-08-491.jpg)
## Initial Data Requirements
- Date
- Time
- Student names of both tutors and students coming for tutoring
- Student IDs
- Course names
- Course IDs
- Athlete status of students
- Professor username
- Professor password

## Current Goals (For Personal Use):
1. Review my previous tutorlab code made in python and cli interface. Understand exactly how it works. Made in database course.
2. Review my previous postgresql database for the tutorlab in database course. 
3. Plan out and understand how it all works together, and how I can make a react website interact with the same exact database but better.
4. Execute the plan, making it and testing it.
5. code review and fix bugs and errors I missed.
6. Done!