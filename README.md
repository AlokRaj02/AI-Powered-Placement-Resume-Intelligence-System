# AI Resume Analyzer 🚀

AI Resume Analyzer is a semantic applicant tracking evaluation engine and campus placement portal. Built using a unified **Python / Django + Django REST Framework** backend connected to your **MongoDB Atlas** database (via `pymongo`) and a **React / Vite** frontend, it processes candidate resumes (PDF, DOCX) and matches them against target job descriptions using Google Gemini AI.

---

## 🛠️ Tech Stack

* **Frontend**: React (v19), Vite, Tailwind CSS v4 with shadcn/ui-style components on Radix UI primitives, Lucide Icons, Sonner (toasts), html2pdf.js (for exporting results)
* **Backend**: Python 3, Django 6, Django REST Framework, `django-cors-headers`
* **Databases**:
  * **MongoDB Atlas (`pymongo`)**: `users`, `admins`, and `analyses` collections (full compatibility with existing Atlas data & `bcrypt` hashes)
  * **Django ORM (SQLite / PostgreSQL)**: Campus Placement drives, student readiness profiles, applications, and audit logs
* **AI Engine**: Google Gemini API (`gemini-2.5-flash`)
* **Parsing**: `pypdf` (PDF extraction), `python-docx` (Word/DOCX text extraction)
* **Authentication**: PyJWT (JSON Web Tokens), `bcrypt` password hashing, Django SMTP (`smtp.gmail.com`) for OTP password reset

---

## 🔑 Environment Variables Reference

Configure `backend/.env` (see `backend/.env.example`):

```env
DJANGO_SECRET_KEY="your-django-secret-key"
DEBUG=True
ALLOWED_HOSTS="localhost,127.0.0.1"
CORS_ALLOWED_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"
CORS_ALLOW_ALL_ORIGINS=True

MONGODB_URI="mongodb+srv://<user>:<password>@<cluster>.mongodb.net/resume_analyzer"
JWT_SECRET="your-secure-jwt-secret-key"
GEMINI_API_KEY="your-gemini-api-key"
GEMINI_MODEL="gemini-2.5-flash"

ADMIN_EMAIL="admin@placement.edu"
ADMIN_PASSWORD="admin123"

# Optional: Password Reset via Gmail SMTP
EMAIL_USER="your_email@gmail.com"
EMAIL_PASS="your_app_password"
```

---

## ⚙️ Local Setup Instructions

```bash
cd ai-resume-analyzer/backend
../venv/bin/pip install -r requirements.txt
../venv/bin/python manage.py migrate
../venv/bin/python manage.py seed_admin
../venv/bin/python manage.py runserver 8000
```

In another terminal:
```bash
cd ai-resume-analyzer/frontend
npm install
npm run dev
```
