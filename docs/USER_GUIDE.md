# DeutschWelt user guide

This guide describes the current website for administrators, teachers, and students. It was checked against the application screens and routes on 10 December 2026. Button names below use the English interface; the German interface may show translated labels.

**Website:** [deutchwelt.vercel.app](https://deutchwelt.vercel.app/)  
**Sign in:** `/login`  
**Student sign up:** `/register`  
**Teacher application:** `/teach/apply`

Do not share passwords between users. Each person should use their own account and role.

## Contents

1. [How the roles work together](#how-the-roles-work-together)
2. [Signing in and account access](#signing-in-and-account-access)
3. [Administrator guide](#administrator-guide)
4. [Teacher guide](#teacher-guide)
5. [Student guide](#student-guide)
6. [Mock exams from creation to results](#mock-exams-from-creation-to-results)
7. [Common problems](#common-problems)

## How the roles work together

| Stage | Student | Administrator | Teacher |
| --- | --- | --- | --- |
| Join | Creates an account and submits registration details | Reviews registration under **Students → Needs approval** | No action |
| Place | Waits for a batch | Adds the student to an active batch and assigns a teacher to the batch | Sees assigned batch and student roster |
| Learn | Opens courses, lectures, materials, and live classes | Maintains courses and oversees users | Publishes lectures, worksheets, announcements, and class sessions |
| Practise | Submits assignments and takes available exams | Can create and oversee exams | Creates level-based writing assignments and batch exams; grades work |
| Track | Views feedback, scores, and progress | Views student and exam information | Reviews submissions and attendance |

**A teacher is assigned to a batch, not directly to a student.** A student can belong to more than one batch. Their assigned teacher is whoever is attached to each current batch.

### Recommended setup order

1. Confirm that an active batch exists for the intended level and that it has capacity.
2. Create or hire the teacher account and assign that teacher to the batch.
3. Approve the student's registration, then add the student to the batch.
4. Ask the teacher to publish the first lecture and schedule a class.
5. Ask the student to sign in and check **Materials**, **Schedule**, **Assignments**, and **Exams**.

The current admin website has controls to list batches, assign teachers, and add or transfer students. **It does not currently expose a batch creation screen.** If there are no active batches, an administrator needs an existing batch created through the application's backend or a future batch management screen before the steps involving batch selection can work.

## Signing in and account access

### Student sign up

1. Open `/register` and complete **Your details**, **Secure your account**, and **Review and submit**.
2. After sign up, the site opens **Complete your student registration**. Enter a current German level, learning goal, and preferred explanation language. A mobile number is optional.
3. Select **Submit registration for admin approval**.
4. The registration page shows **Waiting for admin approval**. Use **Refresh status** after the admin has reviewed it.
5. If the admin requests changes, read the note on this page, update the details, and submit again. After approval, open the student dashboard.

The active sign-up journey does not require a student to click an email verification link before this registration step. The site still has a verification page for older links.

### Teacher account

Prospective teachers can apply at `/teach/apply`. An admin reviews the application and may schedule an interview. **Hire and create teacher account** creates the account and sends a password setup invitation when email delivery is available. An admin can also add a teacher directly from **Teachers**. A teacher must be assigned a batch before batch-specific work appears.

### Login and password help

Open `/login` with the email and password for your account. The site directs you to the dashboard for your role. Use **Forgot password** on the login page if you cannot sign in. If a reset or invitation email does not arrive, check spam and ask an administrator to confirm the email address and account status. Admins can suspend accounts; a suspended user should contact the admin.

## Administrator guide

Open `/admin/dashboard` after signing in as an administrator. The sidebar contains **Students**, **Teachers**, **Teacher Applications**, **Courses**, **Enquiries**, **Exams**, **Exam Overview**, **Settings**, and **Audit Logs**.

### Review a student registration

1. Open **Students** (`/admin/students`). The **Needs approval** filter contains students who submitted their registration details.
2. Find the student by name or email. Check their level and registration status.
3. Select the approval control to approve. Confirm when prompted. The student can then continue to the dashboard.
4. To request changes, use the rejection control and enter a useful review note. The student will see it on their registration page and can submit again.

**Students** also supports search, status filters, **Add Student**, editing account details, blocking or unblocking access, deletion, and CSV export. Deletion is permanent; check the selected record before confirming.

### Enrol, transfer, or remove a student from a batch

1. In **Students**, find the student and select **Manage batches**.
2. The top of the dialog shows **Current batches and teachers**. This is also where to check a student's assigned teacher.
3. Under **Add to a batch**, choose an active batch with free seats and select **Add student**.
4. For a move, use **Transfer between batches** and select the source and destination. The dialog also shows batch change history.
5. To end access to a batch, select **Remove** next to that batch and confirm.

The student needs an account. A full or inactive batch cannot be selected for a new enrolment. Changing a batch affects access to that batch's lectures, materials, assignments, and exams.

### Add, review, and assign teachers

**Direct teacher creation:** Open **Teachers** (`/admin/teachers`) and use the add-teacher action. Enter the teacher's real details and set a private password. Give the credentials to that teacher through an appropriate private channel. The same page allows editing, suspending, deleting, and viewing a teacher's assigned cohorts.

**Application route:** Open **Teacher Applications** (`/admin/teacher-applications`) to review an applicant. Add internal notes, mark an application in review, schedule an interview, then choose **Hire and create teacher account** or **Decline**. For a hired applicant, the page reports whether the password setup invitation was emailed and provides a send-invitation action if still pending.

**Assign a batch:** In **Teachers**, open the teacher's cohort management control and choose an available batch. Their card then lists the assigned cohorts. The small remove control beside a cohort unassigns it. To determine a student's teacher, look at **Students → Manage batches → Current batches and teachers**.

### Manage courses and curriculum

Open **Courses** (`/admin/courses`). Use **Add New Course** to set a title, URL slug, description, CEFR level, estimated hours, price, and publication status. Use a course card's **Preview**, edit, or delete controls to review and maintain it. **Manage lessons & materials** leads to the teacher materials workspace. Course deletion also removes its units and lessons; check the course before confirming.

Course curriculum and teacher-uploaded batch lectures are different content areas. A course can exist without a batch lecture, and a lecture must target a teacher's batch.

### Manage exams and exam visibility

Open **Exams** (`/admin/exams`) to create a batch exam. Choose the batch and one of its assigned teachers, then set the format (**Goethe** or **TELC**), level, duration, passing percentage, allowed attempts, optional opening and closing times, and questions. Save as **Draft** until ready, then **Publish**. Admins can edit an exam while it has no attempts. The exam card also offers status changes such as archive and draft.

Use **Exam Overview** (`/admin/exam-overview`) to inspect a student's batch memberships and the visibility or availability of their exams. This is the first place to check when a student says an exam is missing.

### Follow up on enquiries

Open **Enquiries** (`/admin/enquiries`) for messages submitted through the public contact form. Read the enquiry, update its status, add follow-up details, and save. This is separate from student registrations and teacher applications.

### Settings, storage, and audit logs

Open **Settings** (`/admin/settings`) to maintain public academy settings such as contact email. The page also shows Google Drive connection and storage folder controls for uploaded assets. If Drive is unavailable, check the connection and selected folder here before asking teachers to upload large files. The page requires the database connection to store Drive credentials and file records.

Use **Audit Logs** (`/admin/audit-logs`) to review recorded administrative changes. Do not use the audit log as a substitute for the current status shown on each management page.

## Teacher guide

Open `/teacher/dashboard` after signing in. The sidebar includes **My Batches**, **Learning Materials**, **Class Schedule**, **Create Assignment**, **Submissions**, **Exams**, and **Community**. Teachers can work with their assigned batches.

### Check your batches and roster

1. Open **My Batches** (`/teacher/batches`). Each card shows its level, student count, and student roster.
2. If the page says **No Assigned Batches**, ask an admin to assign a cohort under **Teachers**.
3. The page also has **Add Student** for an existing student account. Enter the student's email; they gain access to that batch's content after enrolment. Coordinate this with the administrator's enrolment process to avoid assigning the wrong cohort.

### Upload a recorded lecture

1. Open **Learning Materials** (`/teacher/materials`) and the **Lectures & Video Classes** tab.
2. Select **Add / Schedule Lecture**. Enter **Lecture Title**, **Target Batch**, **CEFR Level**, and optional description/grammar notes.
3. Under **Video Source**, choose **Upload Video File**. Select or drag in an MP4, WebM, MOV, or MKV file. The website checks for a video file under **500 MB** and offers a preview.
4. Enter the duration in minutes. Optionally add a meeting link and mark the lecture as an interactive live session.
5. Select **Publish Lecture**. Keep the page open while the upload is running. On success, the modal closes and the lecture appears in the list.

Uploaded lecture files use the configured storage connection. If the upload fails, check the message, file size, your batch assignment, and ask an admin to verify **Settings → Google Drive**. Do not repeatedly publish the same file until you know whether the first attempt succeeded.

### Publish a video link or live lecture

In the same lecture dialog, choose **External URL / Embed** and paste a YouTube, Vimeo, or direct video URL. For a live session, add a full Google Meet or Zoom link and select **Mark as Interactive Live Class Session**. Then select **Publish Lecture**. A video URL is optional for a live session; the meeting link should be a real, complete meeting URL. The Google Meet and Zoom shortcut buttons only insert URL prefixes.

### Delete a lecture

In **Lectures & Video Classes**, select the delete icon for the intended lecture and confirm. The lecture disappears from the teacher list and student access to that lecture ends. If the site shows a storage warning after deletion, an admin may need to clean up the underlying uploaded file in Drive later.

### Share worksheets and announcements

**Worksheet:** In **Learning Materials → Worksheets & Cheat Sheets**, select **Upload Material**. Enter a title, target batch, category, description, and a document file. The picker accepts PDF, Word, text, ZIP, MP3, and MP4 files. A document URL field is available as an alternative. Publish and verify it appears in the list. Use the delete control to remove a material.

**Announcement:** In **Learning Materials → Batch Noticeboard**, select **Post Announcement**, choose a batch, enter the title and message, and publish. This is suitable for batch notices and reminders.

### Schedule a class and record attendance

1. Open **Class Schedule** (`/teacher/schedule`).
2. Choose a batch, enter the class title, future date and time, duration (**15–240 minutes**), and full meeting URL. The description is optional.
3. Select **Schedule class**. Batch members receive an in-app notification.
4. From **Scheduled sessions**, select **Open meeting** to join or **Attendance** to mark each enrolled student **Present**, **Late**, **Absent**, or **Excused**; then select **Save attendance**.

The class schedule is the proper place for a dated meeting and attendance. A live lecture entry can also provide a meeting link and learning material.

### Create and grade assignments

Open **Create Assignment** (`/teacher/assignments/new`), enter a writing task, **Target Level**, deadline, maximum points, instructions, and rubric, then select **Publish Assignment to Students**. This form currently targets a level and does **not** offer a batch picker. Students see eligible assignments under **Assignments** and can save a draft or submit a response. Open **Submissions** (`/teacher/submissions`) to inspect submitted work, select **Evaluate & Grade**, enter scores and feedback, and select **Submit Official Grade**. The page also supports editing an existing evaluation.

### Create and grade mock exams

Open **Exams** (`/teacher/exams`). A teacher can create exams for assigned batches, add questions, publish them, and review attempts. See the [mock exam workflow](#mock-exams-from-creation-to-results) below for the full sequence.

## Student guide

After approval, open `/student/dashboard`. The dashboard and sidebar lead to your courses, materials, assignments, exams, schedule, progress, profile, vocabulary trainer, speaking lab, AI tutor, and community.

### Learn and practise

- **Courses** (`/student/courses`): Open available course content and lessons. The lesson player records progress and supports lesson exercises.
- **Materials** (`/student/materials`): Find lectures and downloadable study materials for your batches. Open a lecture to watch its video or use its meeting link.
- **Schedule** (`/student/schedule`): See upcoming and past batch classes, open the meeting link, and use **Check in** when available. You can opt into browser, email, or WhatsApp reminders; email and WhatsApp choices are off until you enable them.
- **Assignments** (`/student/assignments`): Select a task, draft or submit your response, and return later for teacher feedback or a grade.
- **Exams** (`/student/exams`): Take published exams available to your batch during their opening window. See below.
- **Vocabulary** (`/student/vocabulary`): Practise words with the card-based trainer.
- **Speaking** (`/student/speaking`): Record and review speaking practice in the browser.
- **Progress** (`/student/progress`): Check learning activity and achievements. **Profile** (`/student/profile`) contains personal account details.
- **AI Tutor** (`/student/ai-tutor`): Ask learning questions. AI answers can be wrong; use your teacher for official grading or course decisions.
- **Community** (`/student/community`): Participate in the shared learner community.

If a batch lecture, assignment, or exam is missing, first confirm your batch in the admin or teacher roster. Course access and batch access may have different requirements.

## Mock exams from creation to results

### Admin or teacher: build the paper

1. Open **Exams** in your role. A teacher sees assigned batches; an admin can select a batch and its responsible teacher.
2. Enter a title and description. Select **Goethe** or **TELC**, level, duration, pass percentage, maximum attempts, and optional open/close dates.
3. In **Question Builder**, add questions in **Reading**, **Listening**, **Writing**, **Speaking**, or **Language Use** sections. Choose a question type: multiple choice, short answer, writing, or speaking.
4. For each question, supply the prompt, points, and relevant options or answer key. Reading/listening/language questions can have a passage; listening can have an audio URL. Writing/speaking can have a rubric.
5. Save as **Draft** while editing. Check the questions and answer keys, then set the exam to **Published**. An unpublished or archived exam is not available for a new student attempt.

**Speaking questions in the mock exam currently use a typed response/transcript field.** The separate Speaking Lab handles browser audio recording. For listening, the student view can use a supplied audio URL or browser text-to-speech when a script is provided without audio.

### Student: take the paper

1. Open **Exams**. Select **Start** on an available paper, review its instructions, and select **Begin now**.
2. Work through the sections. The interface saves answers while you work and shows the remaining time. If you leave an active attempt, use **Resume** when the exam still permits it.
3. Select **Submit** and confirm. The site warns about unanswered questions. The timer can also submit when it expires.
4. Objective answers are scored automatically. Writing and speaking responses may show **Needs review** until a teacher grades them. When graded, the score, result, and feedback appear on the exam card.

### Teacher: review manual answers

Open **Teacher → Exams**, select **Review** on the paper, inspect submitted attempts, enter a score and optional feedback for each writing or speaking response, add overall feedback, and save the grade. An admin can use **Exam Overview** to investigate missing or inaccessible papers.

## Common problems

| Symptom | What to check |
| --- | --- |
| Student is waiting after sign up | The student must submit the registration form. Admin: **Students → Needs approval**. Student: refresh registration status after review. |
| Student cannot see a teacher | Admin: **Students → Manage batches**. Confirm an active batch and its assigned teachers. |
| Teacher sees no batches | Admin: assign a cohort under **Teachers**. A teacher account alone does not assign a batch. |
| Student cannot see a lecture or worksheet | Confirm the student and lecture/material target the same active batch. Refresh the page after publishing. |
| Video upload fails | Confirm supported format and file under 500 MB. Admin: check database and Drive connection/folder under **Settings**. |
| Student cannot see or start an exam | Confirm batch membership, published status, opening/closing time, attempts remaining, and account access. Admin: inspect **Exam Overview**. |
| “Couldn't load” appears on a page | Reload once, then check sign-in and network connection. If the problem persists for several users, an admin should check the backend/database service and report the page name and error text. |
| Reset or invitation email does not arrive | Check spam, email spelling, and email service configuration. Admin: check the application's delivery status before resending. |

For general help, use the website's **Contact** page (`/contact`). Never put passwords, reset links, or private student data in a public community post.
