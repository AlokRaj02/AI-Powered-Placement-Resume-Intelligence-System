# AI-Powered Placement & Resume Intelligence System (AI Resume Analyzer)

**Software Requirements Specification (SRS)**

| Document Metadata | Details |
| :--- | :--- |
| **Project Name** | AI-Powered Placement & Resume Intelligence System (AI Resume Analyzer) |
| **Course Code** | `<Enter Course Code>` |
| **Course Name** | `<Enter Course Name>` |
| **Student Names** | Alok Raj `<Add Teammate Names if Applicable>` |
| **Student Registration Numbers** | `<Enter Registration Number(s)>` |
| **Prepared For** | Continuous Assessment 3 |
| **Academic Term** | `<Spring 2025 / Current Semester>` |

---

## Table of Contents

- [Revision History](#revision-history)
- [1. Introduction](#1-introduction)
  - [1.1 Purpose](#11-purpose)
  - [1.2 Scope](#12-scope)
  - [1.3 Definitions, Acronyms, and Abbreviations](#13-definitions-acronyms-and-abbreviations)
  - [1.4 References](#14-references)
  - [1.5 Overview](#15-overview)
- [2. General Description](#2-general-description)
  - [2.1 Product Perspective](#21-product-perspective)
  - [2.2 Product Functions](#22-product-functions)
  - [2.3 User Characteristics](#23-user-characteristics)
  - [2.4 General Constraints](#24-general-constraints)
  - [2.5 Assumptions and Dependencies](#25-assumptions-and-dependencies)
- [3. Specific Requirements](#3-specific-requirements)
  - [3.1 External Interface Requirements](#31-external-interface-requirements)
    - [3.1.1 User Interfaces](#311-user-interfaces)
    - [3.1.2 Hardware Interfaces](#312-hardware-interfaces)
    - [3.1.3 Software Interfaces](#313-software-interfaces)
    - [3.1.4 Communications Interfaces](#314-communications-interfaces)
  - [3.2 Functional Requirements](#32-functional-requirements)
    - [3.2.1 Resume Upload, Parsing, and Semantic ATS Analysis](#321-resume-upload-parsing-and-semantic-ats-analysis)
    - [3.2.2 Interactive Analytics Dashboard, Knowledge Base (Docs), and PDF Export](#322-interactive-analytics-dashboard-knowledge-base-docs-and-pdf-export)
    - [3.2.3 Live Resume Optimizer Sandbox & AI Bullet Suggestions](#323-live-resume-optimizer-sandbox--ai-bullet-suggestions)
    - [3.2.4 Authentication, Role-Based Access, and OTP Password Recovery](#324-authentication-role-based-access-and-otp-password-recovery)
    - [3.2.5 Analysis History Archive](#325-analysis-history-archive)
    - [3.2.6 AI Career Assistant Chatbot](#326-ai-career-assistant-chatbot)
    - [3.2.7 Campus Placement Eligibility & Admin Drive Management Module](#327-campus-placement-eligibility--admin-drive-management-module)
  - [3.5 Non-Functional Requirements](#35-non-functional-requirements)
    - [3.5.1 Performance](#351-performance)
    - [3.5.2 Reliability](#352-reliability)
    - [3.5.3 Availability](#353-availability)
    - [3.5.4 Security](#354-security)
    - [3.5.5 Maintainability](#355-maintainability)
    - [3.5.6 Portability](#356-portability)
  - [3.7 Design Constraints](#37-design-constraints)
  - [3.9 Other Requirements](#39-other-requirements)
- [4. Analysis Models](#4-analysis-models)
  - [4.1 Data Flow Diagrams (DFD)](#41-data-flow-diagrams-dfd)
- [5. Github link](#5-github-link)
- [6. DEPLOYED LINK](#6-deployed-link)
- [7. CLIENT APPROVAL PROOF](#7-client-approval-proof)
- [8. CLIENT LOCATION PROOF](#8-client-location-proof)
- [9. TRANSACTION ID PROOF](#9-transaction-id-proof)
- [10. EMAIL ACKNOWLEDGEMENT](#10-email-acknowledgement)
- [11. GST No](#11-gst-no)
- [A. Appendices](#a-appendices)
  - [A.1 Appendix 1: Database Schemas & Models](#a1-appendix-1-database-schemas--models)
  - [A.2 Appendix 2: REST API Endpoint Inventory](#a2-appendix-2-rest-api-endpoint-inventory)

---

## Revision History

| Version | Date | Author(s) | Description of Changes |
| :--- | :--- | :--- | :--- |
| 1.0 | 2026-11-25 | Alok Raj | Initial complete SRS prepared in IEEE 830 format for AI Resume Analyzer |

---

## 1. Introduction

### 1.1 Purpose
The purpose of this Software Requirements Specification (SRS) document is to provide a complete, unambiguous specification of the **AI-Powered Placement & Resume Intelligence System (AI Resume Analyzer)**. It defines the functional capabilities, external interfaces, non-functional quality attributes, design constraints, and data flow models required to develop, verify, and maintain the application.

The intended audience for this SRS includes:
* Course instructors and Continuous Assessment evaluators reviewing system architecture and engineering rigor.
* Frontend, backend, and AI/ML developers implementing or extending the platform.
* QA/testing engineers designing test suites against measurable requirements.
* Institutional placement officers and project stakeholders evaluating system scope.

### 1.2 Scope
1. **Product Name:** **AI-Powered Placement & Resume Intelligence System** (also referred to as **AI Resume Analyzer** / **Resume AI**).
2. **What the Software Will Do:**
   * Ingest candidate resumes in `.pdf`, `.docx`, or plain text formats directly into memory buffers (`Multer`) without persisting raw files on server disk.
   * Perform semantic matching between candidate resumes and target job descriptions (JDs) using the **Google Gemini 2.5 Flash** LLM (`@google/genai`) with structured JSON schema enforcement.
   * Present an interactive analytics dashboard featuring an overall ATS compatibility score (`0–100%`), top-4 skill breakdown scores, missing skills gap list, improvement suggestions, ATS formatting tips, and CV technology explanations (Knowledge Base / Docs).
   * Provide a **Live Resume Optimizer Sandbox** where users edit resume text, generate AI-recommended bullet points for missing skills, re-scan instantly, and export reports to PDF (`html2pdf.js`).
   * Support role-based authentication (`user` and `admin`) with `bcryptjs` password hashing, stateless JWT bearer tokens, and 6-digit SMTP OTP password recovery (`nodemailer`), plus an authenticated **Analysis History Archive**.
   * Include an interactive **AI Career Assistant Chatbot** (`/api/chat`) and an institutional **Campus Placement & Readiness Module** (`/api/p06/*`) covering student eligibility verification (`CGPA >= min_cgpa`, eligible departments, mandatory/preferred skills), readiness evaluation, preparation plans, recruiter candidate views, and an Admin Portal for managing drives, students, and administrator accounts.
3. **What the Software Will Not Do:**
   * It will not guarantee employment or override an external employer's proprietary ATS.
   * It will not persist uploaded binary `.pdf`/`.docx` files to server disk storage (only extracted UTF-8 text and structured results are stored in MongoDB for logged-in users).
   * It does not process monetary payments or payroll transactions.
4. **Application & Measurable Goals:**
   * Replace opaque ATS screening with actionable, real-time diagnostic reports delivered in a single web session.
   * Support sub-second document text extraction in RAM (`pdf-parse` / `mammoth`) and structured JSON AI evaluations via Gemini 2.5 Flash.
   * Automate institutional campus placement drive eligibility checks across multiple departments and student profiles.

### 1.3 Definitions, Acronyms, and Abbreviations
| Term / Acronym | Definition |
| :--- | :--- |
| **SRS** | Software Requirements Specification |
| **ATS** | Applicant Tracking System — automated software used by employers to filter candidate resumes. |
| **JD** | Job Description — target role requirements and responsibilities provided for comparison. |
| **LLM** | Large Language Model (specifically Google `gemini-2.5-flash` via `@google/genai`). |
| **SPA** | Single Page Application built with React 19 and Vite. |
| **REST** | Representational State Transfer architectural style for web APIs. |
| **JWT** | JSON Web Token used for stateless client-server authentication (`jsonwebtoken`). |
| **OTP** | One-Time Password (6-digit numeric code valid for 10 minutes) used for password reset. |
| **ODM / ORM** | Object Document Mapper (Mongoose for MongoDB) / Object Relational Mapper (Django ORM in `p06_backend`). |
| **DRF** | Django REST Framework (`rest_framework`). |
| **CGPA** | Cumulative Grade Point Average used in campus placement eligibility rules. |
| **DFD** | Data Flow Diagram. |
| **CORS** | Cross-Origin Resource Sharing. |

### 1.4 References
1. IEEE Std 830-1998, *IEEE Recommended Practice for Software Requirements Specifications*, IEEE Computer Society.
2. Internal Project Documentation: *AI-Powered-Placement-Resume-Intelligence-System Technical & Academic Project Report (v1.0)* (`PROJECT_REPORT.md`, November 2026).
3. Internal Authentication Guide: *AI Resume Analyzer Authentication & Tokens Documentation* (`AUTH.md`, July 2026).
4. Google AI SDK Documentation: `@google/genai` (`gemini-2.5-flash` structured JSON output), Google LLC.
5. React 19, Vite 8, Express 5, Mongoose 9, and Django 6.1.1 / Django REST Framework official documentation.

### 1.5 Overview
The remainder of this SRS is organized as follows:
* **Section 2 (General Description):** Presents the product perspective, high-level functions, user personas, constraints, and operational assumptions.
* **Section 3 (Specific Requirements):** Details external interfaces (UI, hardware, software, communications), complete functional requirements broken down into Inputs/Processing/Outputs/Error Handling, measurable non-functional requirements, and design constraints.
* **Section 4 (Analysis Models):** Provides Level 0 (Context) and Level 1 Data Flow Diagrams (DFDs) traceable to Section 3.
* **Sections 5–11:** Contain repository, deployment, client approval, location, transaction, email acknowledgement, and GST verification entries required by the course submission template.
* **Appendix A:** Documents database schemas and the REST API endpoint inventory.

---

## 2. General Description

### 2.1 Product Perspective
The **AI-Powered Placement & Resume Intelligence System** is a standalone, full-stack web platform built with a decoupled client-server architecture:
* **Frontend Client (`frontend/`):** React 19 + Vite 8 Single Page Application (`react-router-dom`, `axios`, `lucide-react`, `html2pdf.js`) featuring routes `/`, `/dashboard`, `/optimizer`, `/docs`, `/history`, `/placement`, `/placement/admin`, and `/admin`.
* **Primary Application Backend (`backend/`):** Node.js + Express 5 server (`server.js` + `placementRoutes.js`) using MongoDB Atlas / local MongoDB via Mongoose (`User`, `Admin`, and `Analysis` collections), Multer memory storage, `pdf-parse`, `mammoth`, `bcryptjs`, `jsonwebtoken`, `nodemailer`, and `@google/genai`.
* **Auxiliary Django Placement Microservice (`p06_backend/`):** A Django 6.1.1 + Django REST Framework service (`p06_project` / `placement_p06`) providing relational SQLite/PostgreSQL models (`StudentSkillProfile`, `PlacementDrive`, `EligibilityResult`, `ReadinessAnalysis`, `PreparationPlan`, `RecruiterAccessLog`) under `/api/p06/`. In the default Vercel/Vite setup, `/api/p06` is served directly by the Express router (`backend/placementRoutes.js`) unless `VITE_DJANGO_API_BASE` points to the Django server.

### 2.2 Product Functions
At a summary level, the software performs seven core functions:
1. **In-Memory Resume Extraction & Semantic ATS Scoring:** Parses `.pdf`, `.docx`, or pasted text in RAM and evaluates semantic fit against a JD via Gemini 2.5 Flash.
2. **Diagnostic Dashboard & Educational Docs:** Displays match percentage, 4-skill breakdown scores, missing skills, ATS tips, CV technology explanations, and downloadable PDF reports.
3. **Interactive Resume Optimizer Sandbox:** Lets users edit resume text live, generate 3 AI-tailored bullet points per missing skill, and re-scan to observe updated ATS scores.
4. **Role-Based Authentication & Recovery:** Supports Candidate (`user`) and Placement Officer (`admin`) registration/login, JWT sessions, and Gmail SMTP 6-digit OTP password reset.
5. **Analysis History Archive:** Stores authenticated users' past analyses (up to the 20 most recent records) for review and reloading into the Optimizer.
6. **AI Career Chatbot Widget:** Persistent floating assistant answering questions on ATS optimization, resume bullets, and platform navigation.
7. **Campus Placement & Admin Portal:** Manages company placement drives, evaluates student eligibility (`CGPA`, department, mandatory/preferred skills), supports recruiter candidate lookup, and provides admin drive/student/admin-directory management.

### 2.3 User Characteristics
| User Role | Technical Proficiency | Primary Goals & Permissions |
| :--- | :--- | :--- |
| **Guest Candidate** | Basic web literacy | Upload resume/paste text and JD, run ATS analysis, view Dashboard/Docs, use Optimizer Sandbox and Chatbot without logging in (results not saved to personal archive). |
| **Registered Candidate / Student** | Basic web literacy | All guest features plus persistent Analysis History Archive (`/api/history`), OTP password recovery, and Campus Placement drive browsing and readiness evaluation. |
| **Recruiter (Placement View)** | Basic web literacy | View candidate readiness lists and filter candidates by placement drive in the Placement Module (`/placement`). |
| **Placement Administrator (`admin`)** | Moderate web/admin literacy | Authenticate as Admin, create/edit/approve/reject/delete placement drives, review and manually approve/reject student eligibility, and manage administrator accounts (`/placement/admin`, `/admin`). |

### 2.4 General Constraints
* **Third-Party AI Quota & Latency:** Semantic evaluation, bullet suggestion, and chatbot responses depend on external **Google Gemini 2.5 Flash** API availability, rate limits, and a valid `GEMINI_API_KEY`.
* **Stateless Serverless Compatibility:** Deployment configuration (`vercel.json`) routes `/api/(.*)` to `backend/server.js`; therefore, uploaded files cannot rely on persistent server filesystem storage and must be processed in memory (`multer.memoryStorage()`).
* **Email Delivery Configuration:** Password reset emails require valid Gmail SMTP credentials (`EMAIL_USER`, `EMAIL_PASS` App Password); when unconfigured in local development, the backend falls back to returning a `demoOtp` in the response and logging to console.
* **In-Memory Placement Store (Express Router):** In `backend/placementRoutes.js`, `DRIVES` and student eligibility overrides are maintained in server memory alongside MongoDB-backed `User`/`Admin` records, whereas `p06_backend` persists placement models in SQLite/PostgreSQL.
* **Browser Requirement:** Client-side PDF export (`html2pdf.js`) and SPA routing require a modern JavaScript-enabled browser with `localStorage` enabled.

### 2.5 Assumptions and Dependencies
* **Dependencies:** Node.js (v20+), MongoDB (`MONGODB_URI` or local `127.0.0.1:27017`), Google `@google/genai` SDK, `pdf-parse`, `mammoth`, React 19, Vite 8, and optionally Python 3.14 / Django 6.1.1 for `p06_backend`.
* **Assumptions:**
  * Uploaded PDF files contain selectable text (not flat scanned images without OCR).
  * Users maintain stable internet connectivity for Gemini AI inference and MongoDB Atlas access.
  * Administrators seed or configure `ADMIN_EMAIL` / `ADMIN_PASSWORD` or register via the Admin portal flow.

---

## 3. Specific Requirements

### 3.1 External Interface Requirements

#### 3.1.1 User Interfaces
* **Navigation Bar (`Navbar.jsx`):** Top navigation bar providing links to Hub (`/`), Dashboard (`/dashboard`), Optimizer (`/optimizer`), Knowledge Base (`/docs`), History (`/history`), Placement (`/placement`), Admin Portal (`/placement/admin` when admin), Light/Dark theme toggle, and Auth modal trigger (Login / Register / Forgot Password).
* **Hub / Upload Screen (`UploadForm.jsx`):** Drag-and-drop / file picker for `.pdf` and `.docx` resumes (or raw text input) paired with a Job Description textarea and Analyze trigger.
* **Analytics Dashboard (`Dashboard.jsx`):** Visualizes overall ATS match score, skill breakdown progress bars, missing skills badges, actionable suggestions/ATS tips, and an "Export PDF" button.
* **Live Optimizer Sandbox (`Optimizer.jsx`):** Split/interactive editor for modifying resume text, requesting AI bullet points for missing skills, and re-running analysis.
* **Knowledge Base (`Docs.jsx`) & History (`History.jsx`):** Searchable/structured cards explaining CV technologies and chronological cards of past analyses.
* **Placement Module (`PlacementModule.jsx`) & Admin Console (`PlacementAdmin.jsx`):** Tabbed views for active placement drives, student readiness/preparation plans, recruiter candidate tables, and admin CRUD modals with toast notifications.
* **Floating AI Chat Widget (`ChatWidget.jsx`):** Persistent bottom-right chat drawer accessible across all routes.

#### 3.1.2 Hardware Interfaces
* **Client Device:** Any desktop, laptop, or mobile device with >= 2 GB RAM, display >= 360 px width (responsive layout), and a modern web browser.
* **Server Host:** Minimum Dual-Core 2.0 GHz CPU, 4 GB RAM (for concurrent Node.js buffer parsing and TLS connections), and network interface card for outbound HTTPS to MongoDB Atlas, Gemini API, and SMTP.

#### 3.1.3 Software Interfaces
* **Google Gemini API (`@google/genai`):** Dispatches prompts to model `gemini-2.5-flash` (with `responseMimeType: 'application/json'` for analysis and bullet suggestions, and conversational history array for chat).
* **MongoDB (`mongoose`):** Connects via `MONGODB_URI` (fallback `mongodb://127.0.0.1:27017/resume_analyzer`) to store `User`, `Admin`, and `Analysis` documents.
* **Document Parsers:** `pdf-parse` v1.1.1 (`pdfParse(file.buffer)`) and `mammoth` v1.12.0 (`mammoth.extractRawText({ buffer: file.buffer })`).
* **SMTP Email Transport (`nodemailer`):** Gmail service transport using `EMAIL_USER` and `EMAIL_PASS`.
* **Django / DRF (`p06_backend`, optional):** Django 6.1.1 REST API interfacing with SQLite (`db.sqlite3`) or PostgreSQL (`psycopg` / `USE_POSTGRES=true`).

#### 3.1.4 Communications Interfaces
* **Protocol:** HTTP/1.1 or HTTPS (TLS 1.2+) over TCP/IP.
* **Data Formats:** `application/json` for standard REST requests/responses; `multipart/form-data` for resume file uploads (`POST /api/analyze`).
* **Authentication Header:** `Authorization: Bearer <JWT>` injected automatically by `AuthContext.jsx` into Axios default headers.
* **CORS Policy:** Configured in Express (`http://localhost:5173`, `http://127.0.0.1:5173`, `credentials: true`) and in Vite dev proxy (`/api` -> `http://localhost:5001`).

---

### 3.2 Functional Requirements

#### 3.2.1 Resume Upload, Parsing, and Semantic ATS Analysis
* **3.2.1.1 Introduction:** Core requirement (`FR-01`) enabling candidates to submit a resume and job description for AI-powered semantic ATS scoring (`POST /api/analyze`).
* **3.2.1.2 Inputs:**
  * `resume`: Multipart file upload (`.pdf`, `.docx`, or plain text fallback) OR `resume_text` string in request body.
  * `job_description`: Non-empty text string.
  * Optional `Authorization: Bearer <token>` header (`optionalAuth` middleware).
* **3.2.1.3 Processing:**
  1. Multer buffers the uploaded file in RAM (`memoryStorage`).
  2. Server extracts text based on MIME/extension: `pdfParse(file.buffer)` for `application/pdf`, `mammoth.extractRawText` for `.docx`, or UTF-8 buffer decoding otherwise.
  3. Server constructs prompt combining `AI_PROMPT` with extracted `resume_text` and `job_description` and invokes `gemini-2.5-flash` with `responseMimeType: 'application/json'`.
  4. Server extracts and parses the JSON object (`score`, `missing_skills`, `skills_breakdown` for top 4 JD skills, `cv_explanations`, `feedback.suggestions`, `feedback.ats_tips`).
  5. Server persists an `Analysis` document in MongoDB (linked to `req.user._id` if authenticated).
* **3.2.1.4 Outputs:** HTTP `200 OK` JSON containing `{ id, score, missing_skills, skills_breakdown, cv_explanations, feedback, created_at, resume_text, job_description }`.
* **3.2.1.5 Error Handling:**
  * Missing `job_description` -> HTTP `400` `{ error: "Missing job description" }`.
  * Missing both file and `resume_text` -> HTTP `400` `{ error: "Missing resume file or resume text" }`.
  * Malformed AI output -> HTTP `500` `{ error: "AI returned invalid JSON", details }`.
  * Parsing or upstream Gemini API failure -> HTTP `500` with descriptive error message.

#### 3.2.2 Interactive Analytics Dashboard, Knowledge Base (Docs), and PDF Export
* **3.2.2.1 Introduction:** Requirement (`FR-02`) transforming the JSON analysis output into visual diagnostics, educational skill definitions, and an exportable PDF report (`/dashboard`, `/docs`).
* **3.2.2.2 Inputs:** Analysis result payload returned by `/api/analyze` or loaded from `/api/history`.
* **3.2.2.3 Processing:**
  1. Dashboard renders overall match score (`0–100`), top-4 `skills_breakdown` bars, `missing_skills` gap tags, and `feedback` (`suggestions` and `ats_tips`).
  2. Knowledge Base (`Docs.jsx`) displays `cv_explanations` (`skill` + 1–2 sentence educational `description`) extracted from the candidate's CV.
  3. User triggers PDF export; `html2pdf.js` compiles the formatted report DOM into a downloadable client-side PDF without additional server calls.
* **3.2.2.4 Outputs:** Interactive UI views and a downloaded `.pdf` diagnostic report file.
* **3.2.2.5 Error Handling:** If no active analysis is loaded in state, the UI prompts the user to upload a resume or select a record from History.

#### 3.2.3 Live Resume Optimizer Sandbox & AI Bullet Suggestions
* **3.2.3.1 Introduction:** Requirement (`FR-03`) allowing iterative editing of resume content with AI-generated bullet points tailored to missing skills (`POST /api/optimize/suggest` + re-scan via `POST /api/analyze`).
* **3.2.3.2 Inputs:** `resume_text`, `job_description`, and a selected `missing_skill` string.
* **3.2.3.3 Processing:**
  1. User edits resume text in the Optimizer editor or clicks to generate suggestions for a missing skill.
  2. Backend sends `SUGGEST_PROMPT` + context to `gemini-2.5-flash` requesting 3 realistic, JD-aligned bullet points in JSON (`bullet_points`).
  3. User inserts selected bullet(s) into the resume editor and triggers a re-scan via `POST /api/analyze` using `resume_text` in the request body.
* **3.2.3.4 Outputs:** JSON `{ bullet_points: [string, string, string] }` and updated ATS score upon re-scan.
* **3.2.3.5 Error Handling:**
  * Missing `resume_text`, `job_description`, or `missing_skill` -> HTTP `400` `{ error: "Missing resume text, job description, or missing skill" }`.
  * Invalid JSON from Gemini -> HTTP `500` `{ error: "AI returned invalid JSON" }`.

#### 3.2.4 Authentication, Role-Based Access, and OTP Password Recovery
* **3.2.4.1 Introduction:** Requirement (`FR-04`) governing Candidate (`user`) and Administrator (`admin`) registration, sign-in, JWT issuance, and OTP-based password recovery (`/api/auth/*`).
* **3.2.4.2 Inputs:**
  * Register: `{ username, email, dob, password, phone_number, role?, designation?, department? }`.
  * Login: `{ email, password, loginAsRole? }`.
  * Forgot Password: `{ email }`.
  * Reset Password: `{ email, otp, newPassword }`.
* **3.2.4.3 Processing:**
  1. Registration checks uniqueness across both `User` and `Admin` collections, hashes password with `bcryptjs` (salt rounds = 10), saves document(s) (mirroring admin into `User` for unified auth), and signs a 30-day JWT.
  2. Login checks `Admin` collection (or seeded master admin credentials) when `loginAsRole === 'admin'`, or `User` collection for candidates, verifying password via `bcrypt.compare`.
  3. Forgot Password generates a 6-digit OTP, stores `bcrypt`-hashed `resetOtp` and 10-minute `otpExpiry` on the account, and sends email via Nodemailer (or returns `demoOtp` if SMTP env vars are absent).
  4. Reset Password verifies non-expired OTP hash, hashes `newPassword`, clears OTP fields, and saves.
* **3.2.4.4 Outputs:** Signed JWT `{ token, id, email, role, username }` on register/login (`201`/`200`); confirmation messages on OTP dispatch and reset.
* **3.2.4.5 Error Handling:**
  * Missing required fields or duplicate email -> HTTP `400`.
  * Invalid credentials -> HTTP `401` `{ error: "Invalid email or password" }` (or admin variant).
  * Unknown email on forgot-password -> HTTP `404`.
  * Expired or mismatched OTP -> HTTP `400`.

#### 3.2.5 Analysis History Archive
* **3.2.5.1 Introduction:** Requirement (`FR-05`) providing authenticated users access to their past resume evaluations (`GET /api/history`).
* **3.2.5.2 Inputs:** HTTP `GET` with valid `Authorization: Bearer <token>` header (`protect` middleware).
* **3.2.5.3 Processing:** Middleware verifies JWT and populates `req.user`; route queries `Analysis.find({ userId: req.user._id }).sort({ created_at: -1 }).limit(20)`.
* **3.2.5.4 Outputs:** JSON array of up to 20 past analysis objects (`id`, `score`, `missing_skills`, `skills_breakdown`, `cv_explanations`, `created_at`, `resume_text`, `job_description`, `ai_model`).
* **3.2.5.5 Error Handling:** Missing or invalid JWT -> HTTP `401` `{ error: "Not authorized. Please log in." }`; DB failure -> HTTP `500`.

#### 3.2.6 AI Career Assistant Chatbot
* **3.2.6.1 Introduction:** Requirement (`FR-06`) providing real-time conversational career and platform guidance (`POST /api/chat`).
* **3.2.6.2 Inputs:** `{ message, history }` where `history` is an array of prior `{ sender, text }` turns.
* **3.2.6.3 Processing:** Backend prepends `CHAT_SYSTEM_PROMPT` (describing Resume AI modules and instructions), appends formatted conversation history and latest user `message`, and calls `gemini-2.5-flash`.
* **3.2.6.4 Outputs:** JSON `{ text: <markdown assistant response> }`.
* **3.2.6.5 Error Handling:** Missing `message` -> HTTP `400` `{ error: "Missing message parameter" }`; Gemini API error -> HTTP `500`.

#### 3.2.7 Campus Placement Eligibility & Admin Drive Management Module
* **3.2.7.1 Introduction:** Requirement (`FR-07`) managing campus recruitment drives, student eligibility/readiness evaluations, recruiter candidate browsing, and Placement Officer administration (`/api/p06/*`, implemented in `backend/placementRoutes.js` and mirrored/structured in `p06_backend/`).
* **3.2.7.2 Inputs:**
  * Student/Recruiter views: search query `q`, `studentId`, `driveId`.
  * Admin actions: admin Bearer JWT, drive payload (`company_name`, `role_title`, `min_cgpa`, `package_lpa`, `eligibility_departments`, `mandatory_skills`, `preferred_skills`, `drive_date`), approval status (`APPROVED`/`REJECTED`), manual student eligibility override, or new admin payload.
* **3.2.7.3 Processing:**
  1. `GET /api/p06/drives` filters active, non-rejected placement drives by search query.
  2. `GET /api/p06/evaluate/:studentId/:driveId` & `/overview/:studentId` evaluate `CGPA >= min_cgpa`, department membership, and mandatory/preferred skill overlap, computing eligibility status, gap reasons, readiness score, and preparation plan.
  3. `GET /api/p06/recruiter/students` returns candidate readiness records (and logs audit access in `p06_backend`).
  4. Admin endpoints (`/api/p06/admin/*`) verify admin authorization and perform drive CRUD, approval status updates, student eligibility overrides, and `Admin` directory listing/creation.
* **3.2.7.4 Outputs:** Structured JSON lists/objects for drives, evaluations, readiness scores, student oversight, and admin records.
* **3.2.7.5 Error Handling:** Unknown drive/student ID -> HTTP `404`; unauthorized admin request -> HTTP `401`/`403`; validation errors -> HTTP `400`.

---

### 3.5 Non-Functional Requirements

#### 3.5.1 Performance
* **In-Memory Parsing:** PDF and DOCX text extraction in Multer RAM buffers shall complete in **<= 500 ms** for standard resumes up to 5 MB (typically < 100 ms in local benchmarks).
* **Standard API Response:** Non-AI endpoints (`/api/auth/*`, `/api/history`, `/api/p06/drives`) shall respond in **<= 500 ms** under normal load.
* **AI Inference Latency:** `/api/analyze`, `/api/optimize/suggest`, and `/api/chat` responses depend on Gemini 2.5 Flash network round-trip and shall complete within **<= 10 seconds** for 95% of requests.

#### 3.5.2 Reliability
* **AI Output Resilience:** The backend shall extract the outermost `{ ... }` JSON substring from Gemini responses before `JSON.parse` to tolerate accidental surrounding text without crashing.
* **Database Initialization Resilience:** On startup (`connectDB`), if MongoDB connects, the server automatically ensures the default admin account exists (`seedAdminUser`) idempotently without duplicating records.
* **No Disk Leak:** Because `multer.memoryStorage()` is used, temporary upload files never accumulate on server storage.

#### 3.5.3 Availability
* **Stateless API Tier:** Deployed on Vercel serverless functions (`vercel.json`) with Vite static frontend caching, targeting **>= 99.5% uptime** (bounded by upstream MongoDB Atlas, Vercel, and Google Gemini availability).
* **Graceful Degradation:** Guest users can still run resume analyses, use the Optimizer, and chat even without signing in (`optionalAuth`).

#### 3.5.4 Security
* **Password Hashing:** All user and admin passwords and 6-digit reset OTPs shall be hashed using `bcryptjs` with salt factor `10` before persistence; plaintext passwords or OTPs shall never be stored in MongoDB.
* **Stateless Token Auth:** JWTs signed with `JWT_SECRET` expire after `30d`; protected routes (`/api/history`, `/api/p06/admin/*`) reject unauthenticated or non-admin requests with HTTP `401`/`403`.
* **OTP Expiry:** Password reset OTPs automatically expire after **10 minutes** (`Date.now() > account.otpExpiry`).
* **Zero-Disk Privacy:** Candidate resume binaries exist only in volatile RAM during text extraction.
* **CORS Restriction:** Express CORS restricts browser origins to configured client hosts (`localhost:5173`, `127.0.0.1:5173` in dev, same-origin in Vercel production).

#### 3.5.5 Maintainability
* **Modular Separation:** Frontend components (`UploadForm`, `Dashboard`, `Optimizer`, `Docs`, `History`, `PlacementModule`, `PlacementAdmin`, `ChatWidget`, `AuthContext`), backend models (`User`, `Admin`, `Analysis`), middleware (`auth.js`), and placement routes (`placementRoutes.js`) are cleanly separated by responsibility.
* **Linting & Standards:** Frontend enforces ESLint (`npm run lint`) with React Hooks and React Refresh rules.
* **Environment-Driven Config:** Secrets (`GEMINI_API_KEY`, `MONGODB_URI`, `JWT_SECRET`, `EMAIL_USER`, `EMAIL_PASS`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) are isolated in `.env`.

#### 3.5.6 Portability
* **Cross-Platform Runtime:** Runs on macOS, Linux, and Windows via Node.js v20+ and Python 3.x (for `p06_backend`), and deploys cleanly to Vercel (`vercel.json`) or Render.
* **Browser Portability:** Responsive React SPA compatible with Google Chrome 90+, Mozilla Firefox 88+, Apple Safari 14+, and Microsoft Edge.
* **Database Portability:** `p06_backend/p06_project/settings.py` supports seamless switching between SQLite (`db.sqlite3`) and PostgreSQL (`USE_POSTGRES=true`).

---

### 3.7 Design Constraints
* **Technology Stack Mandates:** Frontend must use React 19 + Vite 8; Primary Backend must use Express 5 + Mongoose 9; AI engine must use Google Gemini 2.5 Flash (`@google/genai`); Placement microservice (`p06_backend`) follows Django 6.1.1 + DRF conventions.
* **Serverless Deployment Constraint (`vercel.json`):** All API endpoints must live under `/api/*` and avoid local filesystem writes.
* **JSON Schema Contract:** Gemini evaluation responses must conform to the 5-key schema (`score`, `missing_skills`, `skills_breakdown`, `cv_explanations`, `feedback`) expected by `Dashboard.jsx` and `Analysis.js`.

---

### 3.9 Other Requirements
* **Theme Accessibility:** The UI shall support both Light and Dark mode themes persisted client-side.
* **Documentation Transparency:** API authentication flows and token setup must remain documented in `AUTH.md` and `PROJECT_REPORT.md` for developer onboarding.

---

## 4. Analysis Models

### 4.1 Data Flow Diagrams (DFD)

#### Level 0 DFD (Context Diagram)
Traceable to Sections **3.1** and **3.2.1–3.2.7**: shows external entities (Candidate, Recruiter, Placement Admin, Google Gemini 2.5 Flash API, Gmail SMTP) interacting with the central system.

```mermaid
flowchart LR
    Candidate["Candidate / Student"]
    Recruiter["Recruiter"]
    Admin["Placement Officer (Admin)"]
    System(("AI Resume Analyzer\n& Placement System"))
    Gemini["Google Gemini 2.5 Flash API"]
    SMTP["Gmail SMTP Server"]

    Candidate -- "Resume (PDF/DOCX), JD,\nAuth Credentials, Chat Query" --> System
    System -- "ATS Score, Skills Breakdown, Docs,\nOptimizer Bullets, PDF, Eligibility" --> Candidate

    Recruiter -- "Drive Filter Query" --> System
    System -- "Candidate Readiness List" --> Recruiter

    Admin -- "Admin Login, Drive CRUD,\nEligibility Overrides" --> System
    System -- "Drive/Student Oversight Reports" --> Admin

    System -- "Prompts (Resume + JD / Suggest / Chat)" --> Gemini
    Gemini -- "Structured JSON / Markdown Reply" --> System

    System -- "6-Digit Password Reset OTP" --> SMTP
```

#### Level 1 DFD (Core Subsystems & Data Stores)
Traceable to Functional Requirements **FR-01 (`3.2.1`) through FR-07 (`3.2.7`)**:

```mermaid
flowchart TD
    Candidate["Candidate / Student"]
    Admin["Placement Admin"]

    P1(["1.0 Auth & OTP\nManagement\n(FR-04)"])
    P2(["2.0 In-Memory Resume\nParser (Multer + pdf-parse/mammoth)\n(FR-01)"])
    P3(["3.0 AI Semantic Analysis\n& Optimizer Engine\n(FR-01, FR-03, FR-06)"])
    P4(["4.0 Dashboard, History\n& PDF Export\n(FR-02, FR-05)"])
    P5(["5.0 Campus Placement &\nEligibility Engine\n(FR-07)"])

    D1[("D1: Users Collection")]
    D2[("D2: Admins Collection")]
    D3[("D3: Analyses Collection")]
    D4[("D4: Placement Drives &\nReadiness Store")]

    Gemini["Google Gemini 2.5 Flash"]
    SMTP["Nodemailer SMTP"]

    Candidate -- "Register / Login / Reset" --> P1
    Admin -- "Admin Login / Create Admin" --> P1
    P1 <--> D1
    P1 <--> D2
    P1 -- "OTP Email" --> SMTP
    P1 -- "JWT Token" --> Candidate

    Candidate -- "Resume File + JD" --> P2
    P2 -- "Sanitized UTF-8 Text" --> P3
    Candidate -- "Missing Skill / Chat Msg" --> P3
    P3 -- "Prompt + Context" --> Gemini
    Gemini -- "Structured JSON / Chat Text" --> P3
    P3 -- "Save Analysis" --> D3
    P3 -- "Analysis / Bullets / Reply" --> P4

    Candidate -- "View History (JWT)" --> P4
    D3 -- "Past 20 Analyses" --> P4
    P4 -- "Dashboard UI / Exported PDF" --> Candidate

    Candidate -- "Browse Drives / Check Readiness" --> P5
    Admin -- "Manage Drives / Overrides" --> P5
    P5 <--> D4
    P5 -- "Eligibility & Prep Plan" --> Candidate
```

---

## 5. Github link
* **Repository URL:** [https://github.com/AlokRaj02/AI-Powered-Placement-Resume-Intelligence-System](https://github.com/AlokRaj02/AI-Powered-Placement-Resume-Intelligence-System)

---

## 6. DEPLOYED LINK
* **Live Application URL:** `<Insert Vercel / Render Deployed URL, e.g., https://ai-resume-analyzer.vercel.app>`
* **Vercel Project Identifier (from `.vercel/project.json`):** `ai-resume-analyzer` (`prj_IzMqkPHNDDVU033a6VGsE8UbjMxA`)

---

## 7. CLIENT APPROVAL PROOF
* `<Attach screenshot / signed approval letter / email confirmation from client or faculty mentor approving project scope & deliverables>`

---

## 8. CLIENT LOCATION PROOF
* `<Attach geotagged photo / Google Maps location screenshot / official organization address proof of client>`

---

## 9. TRANSACTION ID PROOF
* `<Attach payment / project sponsorship / API billing / invoice transaction receipt screenshot & Transaction ID, or mark "N/A — Academic Open-Source Project" if instructed by faculty>`

---

## 10. EMAIL ACKNOWLEDGEMENT
* `<Attach screenshot of official email acknowledgement thread from client / Placement Cell / supervisor>`

---

## 11. GST No
* `<Enter Client / Vendor GSTIN (15-digit Goods and Services Tax Identification Number), or "N/A — Academic Project" if not applicable>`

---

## A. Appendices

### A.1 Appendix 1: Database Schemas & Models

#### MongoDB / Mongoose Models (`backend/models/`)
1. **`User` (`User.js`):** `email` (unique), `username`, `dob`, `phone_number`, `password` (bcrypt), `role` (`'user' | 'admin'`), `resetOtp`, `otpExpiry`, `timestamps`.
2. **`Admin` (`Admin.js`, collection `admins`):** `username`, `email` (unique), `password` (bcrypt), `role`, `dob`, `designation`, `department`, `phone_number`, `permissions`, `resetOtp`, `otpExpiry`, `last_login`, `timestamps`.
3. **`Analysis` (`Analysis.js`):** `userId` (ref `User`, optional for guests), `resume_text`, `job_description`, `score`, `missing_skills` (`[String]`), `feedback` (`{ suggestions, ats_tips }`), `skills_breakdown` (`[{ name, score }]`), `cv_explanations` (`[{ skill, description }]`), `ai_model` (`'gemini'`), `created_at`.

#### Django ORM Models (`p06_backend/placement_p06/models.py`)
1. `StudentSkillProfile` (`student_id`, `student_name`, `email`, `department`, `cgpa`, `skills`, `projects`, `assessments`, `certifications`, `updated_at`)
2. `PlacementDrive` (`company_name`, `role_title`, `description`, `eligibility_departments`, `min_cgpa`, `mandatory_skills`, `preferred_skills`, `drive_date`, `is_active`, `created_at`)
3. `EligibilityResult` (`student_id`, `drive` FK, `is_eligible`, `status`, `gap_reasons`, `checked_at`)
4. `ReadinessAnalysis` (`student_id`, `drive` FK, `readiness_score`, `skill_match_percentage`, `evidence_score`, `matched_skills`, `missing_mandatory_skills`, `missing_preferred_skills`, `analyzed_at`)
5. `PreparationPlan` (`student_id`, `drive` FK, `recommended_steps`, `recommended_projects`, `learning_resources`, `created_at`)
6. `RecruiterAccessLog` (`recruiter_id`, `recruiter_email`, `student_id`, `action`, `drive` FK, `timestamp`)

---

### A.2 Appendix 2: REST API Endpoint Inventory

| Category | Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Health** | `GET` | `/` | Public | API health check |
| **Auth** | `POST` | `/api/auth/register` | Public | Register candidate or admin; returns JWT |
| **Auth** | `POST` | `/api/auth/login` | Public | Login candidate or admin; returns JWT |
| **Auth** | `POST` | `/api/auth/forgot-password` | Public | Generate & email 6-digit OTP (10-min expiry) |
| **Auth** | `POST` | `/api/auth/reset-password` | Public | Verify OTP and update hashed password |
| **AI Core** | `POST` | `/api/analyze` | Optional JWT | Parse resume & evaluate against JD via Gemini 2.5 Flash |
| **AI Core** | `POST` | `/api/optimize/suggest` | Optional JWT | Generate 3 resume bullet points for a missing skill |
| **AI Core** | `GET` | `/api/history` | Bearer JWT | Fetch user's last 20 analysis records |
| **AI Core** | `POST` | `/api/chat` | Public | Conversational AI career assistant |
| **Placement** | `GET` | `/api/p06/drives` | Public | List active placement drives |
| **Placement** | `GET` | `/api/p06/overview/:studentId` | Public | Evaluate student across all active drives |
| **Placement** | `GET` | `/api/p06/evaluate/:studentId/:driveId` | Public | Evaluate student readiness & prep plan for one drive |
| **Placement** | `GET` | `/api/p06/recruiter/students` | Public | List candidate readiness for recruiters |
| **Admin** | `POST` | `/api/p06/admin/login` | Public | Admin placement portal login |
| **Admin** | `GET/POST` | `/api/p06/admin/drives` | Admin JWT | List all drives / Create new drive |
| **Admin** | `PUT/PATCH/DELETE` | `/api/p06/admin/drives/:id` (`/status`) | Admin JWT | Edit, approve/reject, or delete drive |
| **Admin** | `GET/PATCH` | `/api/p06/admin/students` (`/:studentId/eligibility`) | Admin JWT | View students / Override eligibility status |
| **Admin** | `GET/POST` | `/api/p06/admin/admins-list`, `/create-admin` | Admin JWT | List or create admin accounts |
