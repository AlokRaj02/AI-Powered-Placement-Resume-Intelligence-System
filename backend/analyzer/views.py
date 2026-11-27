import datetime
import random
import re

from django.conf import settings
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .mongo import (
    admins_col,
    analyses_col,
    hash_password,
    users_col,
    verify_password,
)
from .utils import (
    call_gemini,
    create_jwt_token,
    extract_json_from_text,
    extract_resume_text,
    extract_text_from_pdf_via_gemini,
    get_request_user,
    send_otp_email,
)

AI_PROMPT = """You are an expert ATS (Applicant Tracking System) and senior recruiter.
Given a candidate's resume text and a job description, analyze how well they match.
You must return only a valid JSON response with the following structure, and nothing else (no markdown wrappers like ```json):
{
  "score": <number between 0 and 100 representing the match percentage>,
  "missing_skills": ["skill1", "skill2"],
  "skills_breakdown": [
    { "name": "Skill Name 1", "score": <number between 0 and 100 representing match percentage> }
  ],
  "cv_explanations": [
    { "skill": "Skill/Technology Name", "description": "A 1-2 sentence brief educational explanation of what this technology, skill, or concept is and what it is used for." }
  ],
  "feedback": {
    "suggestions": ["suggestion1", "suggestion2"],
    "ats_tips": ["tip1", "tip2"]
  }
}
Please extract the top 4 key skills/competencies required in the job description and score how well the candidate matches each. Also, identify the main technologies, languages, frameworks, or methodologies present in the candidate's CV, and provide a brief (1-2 sentences) educational description explaining what each is.
"""

CHAT_SYSTEM_PROMPT = """You are the AI Chatbot Assistant for the "Resume AI" (AI Resume Analyzer) application.
Your goal is to help users understand this website, explain how its features work, guide them on optimizing their resumes, and answer questions about the project's technical architecture.
Be professional, friendly, concise, and helpful. Keep responses under 4 sentences unless asked for detailed explanations, and format them in clear markdown.

Details about this project & website:
1. What is this app?
   Resume AI is a semantic applicant tracking evaluation engine. It processes resumes (PDF, DOCX) and matches them against job descriptions.
2. Tech Stack:
   - Frontend: React, Vite, Vanilla CSS, Lucide Icons, html2pdf.js.
   - Backend: Python, Django, Django REST Framework, MongoDB Atlas (PyMongo).
   - AI Engine: Google Gemini API (gemini-2.5-flash).
3. Core Features:
   - Hub: Upload resume and paste job description to analyze.
   - Dashboard: Renders an overall match score, skill breakdown progress bars, missing skills gap list, and improvement feedback. Export reports as PDF.
   - Optimizer Sandbox: A live text editor where users edit their CV, get AI-suggested bullet points for missing skills, and instantly rescan to update the score.
   - Knowledge Base (Docs): Extracted educational explanations for every technology/skill found in the user's CV.
   - Archive (History): Logged-in users can browse their past analyses and open them directly in the Sandbox.
   - Placement Module: Campus placement drive eligibility, readiness scoring, applications, What-If simulator, and Placement Officer admin portal.
4. Themes: Supports Light and Dark mode switching in the top right.

When answering, reference these details. If asked to write a resume bullet point, make it look professional and impact-driven."""


def _iso(dt):
    if isinstance(dt, datetime.datetime):
        return dt.isoformat()
    return str(dt) if dt is not None else None


@api_view(['GET'])
@permission_classes([AllowAny])
def health_check(request):
    return Response({'message': 'AI Resume Analyzer API is running successfully!'})


@api_view(['POST'])
@permission_classes([AllowAny])
def register_user(request):
    try:
        data = request.data
        username = (data.get('username') or '').strip()
        email = (data.get('email') or '').strip().lower()
        dob_raw = data.get('dob')
        password = data.get('password') or ''
        phone_number = (data.get('phone_number') or '').strip()
        role = (data.get('role') or 'user').strip().lower()

        if not email or not password or not username or not phone_number:
            return Response(
                {'error': 'Name, email, phone number, and password are required'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if role == 'admin':
            return Response(
                {
                    'error': (
                        'Teacher / Placement Authority accounts cannot be self-registered. '
                        'Please contact an existing Placement Authority.'
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        users = users_col()
        admins = admins_col()
        if users.find_one({'email': email}) or admins.find_one({'email': email}):
            return Response(
                {'error': 'An account with this email address already exists'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user_dob = datetime.datetime(1990, 1, 1, tzinfo=datetime.timezone.utc)
        if dob_raw:
            try:
                parsed_date = datetime.date.fromisoformat(str(dob_raw)[:10])
                user_dob = datetime.datetime(
                    parsed_date.year, parsed_date.month, parsed_date.day, tzinfo=datetime.timezone.utc
                )
            except ValueError:
                pass

        now = datetime.datetime.now(datetime.timezone.utc)
        result = users.insert_one({
            'username': username,
            'email': email,
            'dob': user_dob,
            'password': hash_password(password),
            'phone_number': phone_number,
            'role': 'user',
            'createdAt': now,
            'updatedAt': now,
        })

        user_id_str = str(result.inserted_id)
        token = create_jwt_token(user_id_str, 'user', email, username, expires_days=30)
        return Response(
            {
                'token': token,
                'id': user_id_str,
                'email': email,
                'role': 'user',
                'username': username,
            },
            status=status.HTTP_201_CREATED,
        )
    except Exception as exc:
        return Response({'error': f'Registration failed: {exc}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([AllowAny])
def login_user(request):
    try:
        data = request.data
        email_or_username = (data.get('email') or '').strip()
        password = data.get('password') or ''
        login_as_role = (data.get('loginAsRole') or '').strip().lower()

        if not email_or_username or not password:
            return Response({'error': 'Email and password are required'}, status=status.HTTP_400_BAD_REQUEST)

        input_id = email_or_username.lower()
        name_regex = {'$regex': f'^{re.escape(input_id)}$', '$options': 'i'}
        admin_email = (getattr(settings, 'ADMIN_EMAIL', 'admin@placement.edu') or 'admin@placement.edu').strip().lower()
        admin_pass = getattr(settings, 'ADMIN_PASSWORD', 'admin123') or 'admin123'

        users = users_col()
        admins = admins_col()
        now = datetime.datetime.now(datetime.timezone.utc)

        # 1. Admin login path (dedicated 'admins' collection first, then 'users' with role='admin')
        if login_as_role == 'admin':
            admin_doc = admins.find_one({'$or': [{'email': input_id}, {'username': name_regex}]})

            if not admin_doc and input_id in (admin_email, 'admin') and password == admin_pass:
                new_admin = {
                    'email': admin_email,
                    'username': 'Placement Super Admin',
                    'password': hash_password(admin_pass),
                    'role': 'admin',
                    'designation': 'Head Placement Officer',
                    'department': 'Training & Placement Cell',
                    'phone_number': '+91-9876543210',
                    'permissions': ['manage_drives', 'manage_students', 'manage_eligibility', 'system_admin'],
                    'last_login': now,
                    'createdAt': now,
                    'updatedAt': now,
                }
                res_ins = admins.insert_one(new_admin)
                new_admin['_id'] = res_ins.inserted_id
                admin_doc = new_admin

            is_from_admins_col = admin_doc is not None
            if not admin_doc:
                admin_doc = users.find_one({
                    '$or': [{'email': input_id}, {'username': name_regex}],
                    'role': 'admin',
                })

            if admin_doc and (
                admin_doc.get('password') == admin_pass
                or verify_password(password, admin_doc.get('password', ''))
            ):
                if is_from_admins_col:
                    admins.update_one(
                        {'_id': admin_doc['_id']},
                        {'$set': {'last_login': now, 'updatedAt': now}},
                    )
                admin_id_str = str(admin_doc['_id'])
                token = create_jwt_token(
                    admin_id_str,
                    'admin',
                    admin_doc['email'],
                    admin_doc.get('username', 'Placement Officer'),
                    expires_days=30,
                )
                return Response({
                    'token': token,
                    'id': admin_id_str,
                    'email': admin_doc['email'],
                    'role': 'admin',
                    'username': admin_doc.get('username', 'Placement Officer'),
                    'designation': admin_doc.get('designation') or 'Placement Officer',
                })

            return Response(
                {'error': 'Invalid administrator email or password'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        # 2. Candidate / User Authentication
        user = users.find_one({'$or': [{'email': input_id}, {'username': name_regex}]})
        if user and verify_password(password, user.get('password', '')):
            user_role = user.get('role') or 'user'
            user_id_str = str(user['_id'])
            token = create_jwt_token(
                user_id_str, user_role, user['email'], user.get('username', ''), expires_days=30
            )
            return Response({
                'token': token,
                'id': user_id_str,
                'email': user['email'],
                'role': user_role,
                'username': user.get('username', ''),
            })

        # Fallback for configured admin credentials if entered in user tab
        if input_id in (admin_email, 'admin') and password == admin_pass:
            token = create_jwt_token('admin_root', 'admin', admin_email, 'Placement Super Admin', expires_days=30)
            return Response({
                'token': token,
                'id': 'admin_root',
                'email': admin_email,
                'role': 'admin',
                'username': 'Placement Super Admin',
            })

        return Response({'error': 'Invalid email or password'}, status=status.HTTP_401_UNAUTHORIZED)
    except Exception:
        return Response({'error': 'Login failed'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([AllowAny])
def forgot_password(request):
    try:
        email = (request.data.get('email') or '').strip().lower()
        if not email:
            return Response({'error': 'Email is required'}, status=status.HTTP_400_BAD_REQUEST)

        admins = admins_col()
        users = users_col()

        admin_acc = admins.find_one({'email': email})
        user_acc = users.find_one({'email': email})

        if not admin_acc and not user_acc:
            return Response(
                {'error': 'No registered account found with this email'},
                status=status.HTTP_404_NOT_FOUND,
            )

        otp = str(random.randint(100000, 999999))
        hashed_otp = hash_password(otp)
        now = datetime.datetime.now(datetime.timezone.utc)
        expiry = now + datetime.timedelta(minutes=10)

        if admin_acc:
            admins.update_one(
                {'_id': admin_acc['_id']},
                {'$set': {'resetOtp': hashed_otp, 'otpExpiry': expiry, 'updatedAt': now}},
            )
        if user_acc:
            users.update_one(
                {'_id': user_acc['_id']},
                {'$set': {'resetOtp': hashed_otp, 'otpExpiry': expiry, 'updatedAt': now}},
            )

        is_admin = bool(admin_acc or (user_acc and user_acc.get('role') == 'admin'))
        sent = send_otp_email(email, otp, is_admin=is_admin)
        if not sent:
            return Response({
                'message': f'Authorization OTP generated. (For testing: {otp})',
                'demoOtp': otp,
            })

        return Response({'message': 'OTP transmitted to email'})
    except Exception:
        return Response(
            {'error': 'Failed to process password reset request'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@api_view(['POST'])
@permission_classes([AllowAny])
def reset_password(request):
    try:
        email = (request.data.get('email') or '').strip().lower()
        otp = str(request.data.get('otp') or '').strip()
        new_password = request.data.get('newPassword') or ''

        if not email or not otp or not new_password:
            return Response(
                {'error': 'Email, OTP, and new password are required'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        admins = admins_col()
        users = users_col()

        admin_acc = admins.find_one({'email': email})
        user_acc = users.find_one({'email': email})
        primary = admin_acc or user_acc

        if not primary or not primary.get('resetOtp') or not primary.get('otpExpiry'):
            return Response(
                {'error': 'Invalid or expired password reset request'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        expiry = primary['otpExpiry']
        if isinstance(expiry, datetime.datetime) and expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=datetime.timezone.utc)
        now = datetime.datetime.now(datetime.timezone.utc)

        if isinstance(expiry, datetime.datetime) and now > expiry:
            return Response(
                {'error': 'OTP has expired. Please request a new one.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not verify_password(otp, primary['resetOtp']):
            return Response({'error': 'Invalid OTP entered'}, status=status.HTTP_400_BAD_REQUEST)

        hashed_pw = hash_password(new_password)
        update_op = {
            '$set': {'password': hashed_pw, 'updatedAt': now},
            '$unset': {'resetOtp': '', 'otpExpiry': ''},
        }
        if admin_acc:
            admins.update_one({'_id': admin_acc['_id']}, update_op)
        if user_acc:
            users.update_one({'_id': user_acc['_id']}, update_op)

        return Response({'message': 'Password override successful! You may now sign in.'})
    except Exception:
        return Response({'error': 'Password reset failed'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([AllowAny])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def analyze_resume(request):
    try:
        user_doc, _ = get_request_user(request)
        job_description = request.data.get('job_description') or ''
        body_resume_text = request.data.get('resume_text') or ''
        uploaded_file = request.FILES.get('resume')

        if not job_description:
            return Response({'error': 'Missing job description'}, status=status.HTTP_400_BAD_REQUEST)
        if not uploaded_file and not body_resume_text:
            return Response({'error': 'Missing resume file or resume text'}, status=status.HTTP_400_BAD_REQUEST)

        if uploaded_file:
            resume_text, raw_pdf_bytes, _ = extract_resume_text(uploaded_file)
            if not resume_text and raw_pdf_bytes:
                resume_text = extract_text_from_pdf_via_gemini(raw_pdf_bytes)
        else:
            resume_text = str(body_resume_text)

        if not resume_text.strip():
            return Response(
                {'error': 'Could not extract readable text from the uploaded resume.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ai_text = call_gemini(
            [
                {'text': AI_PROMPT},
                {'text': f'RESUME:\n{resume_text}\n\nJOB DESCRIPTION:\n{job_description}'},
            ],
            response_mime_type='application/json',
        )

        try:
            ai_result = extract_json_from_text(ai_text)
        except Exception:
            return Response(
                {'error': 'AI returned invalid JSON', 'details': ai_text},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        now = datetime.datetime.now(datetime.timezone.utc)
        doc = {
            'resume_text': resume_text,
            'job_description': job_description,
            'score': ai_result.get('score', 0),
            'missing_skills': ai_result.get('missing_skills') or [],
            'skills_breakdown': ai_result.get('skills_breakdown') or [],
            'cv_explanations': ai_result.get('cv_explanations') or [],
            'feedback': ai_result.get('feedback') or {},
            'ai_model': 'gemini',
            'created_at': now,
        }
        if user_doc and user_doc.get('_id') is not None:
            doc['userId'] = user_doc['_id']

        res_ins = analyses_col().insert_one(doc)
        return Response({
            'id': str(res_ins.inserted_id),
            'score': doc['score'],
            'missing_skills': doc['missing_skills'],
            'skills_breakdown': doc['skills_breakdown'],
            'cv_explanations': doc['cv_explanations'],
            'feedback': doc['feedback'],
            'created_at': _iso(doc['created_at']),
            'resume_text': doc['resume_text'],
            'job_description': doc['job_description'],
        })
    except Exception as exc:
        return Response(
            {'error': str(exc) or 'An error occurred during analysis'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@api_view(['POST'])
@permission_classes([AllowAny])
def optimize_suggest(request):
    try:
        resume_text = request.data.get('resume_text') or ''
        job_description = request.data.get('job_description') or ''
        missing_skill = request.data.get('missing_skill') or ''

        if not resume_text or not job_description or not missing_skill:
            return Response(
                {'error': 'Missing resume text, job description, or missing skill'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        suggest_prompt = """You are a professional ATS resume optimizer and recruiter.
Given a candidate's resume text, a target job description, and a specific missing skill, generate 3 tailored, highly professional bullet points or achievement statements that the candidate can naturally add to their resume to demonstrate experience/proficiency with the missing skill.
Guidelines:
1. Make them sound realistic based on the candidate's existing background (do not invent grand titles, but frame skills realistically in tech/engineering contexts).
2. Align them with the context of the job description.
3. Keep each suggestion concise (1-2 sentences).
4. Return only a valid JSON response with the following structure, and nothing else (no markdown wrappers like ```json):
{
  "bullet_points": [
    "Generated bullet point 1",
    "Generated bullet point 2",
    "Generated bullet point 3"
  ]
}"""

        ai_text = call_gemini(
            [
                {'text': suggest_prompt},
                {
                    'text': (
                        f'CANDIDATE RESUME:\n{resume_text}\n\n'
                        f'TARGET JOB DESCRIPTION:\n{job_description}\n\n'
                        f'MISSING SKILL TO INTEGRATE:\n{missing_skill}'
                    )
                },
            ],
            response_mime_type='application/json',
        )

        try:
            ai_result = extract_json_from_text(ai_text)
        except Exception:
            return Response(
                {'error': 'AI returned invalid JSON', 'details': ai_text},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(ai_result)
    except Exception as exc:
        return Response(
            {'error': str(exc) or 'An error occurred during suggestion generation'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@api_view(['GET'])
@permission_classes([AllowAny])
def history_list(request):
    try:
        user_doc, _ = get_request_user(request)
        if not user_doc:
            return Response({'error': 'Not authorized. Please log in.'}, status=status.HTTP_401_UNAUTHORIZED)

        cursor = analyses_col().find({'userId': user_doc['_id']}).sort('created_at', -1).limit(20)
        result = [
            {
                'id': str(item['_id']),
                'score': item.get('score', 0),
                'missing_skills': item.get('missing_skills') or [],
                'skills_breakdown': item.get('skills_breakdown') or [],
                'cv_explanations': item.get('cv_explanations') or [],
                'created_at': _iso(item.get('created_at')),
                'resume_text': item.get('resume_text', ''),
                'job_description': item.get('job_description', ''),
                'ai_model': item.get('ai_model') or 'gemini',
            }
            for item in cursor
        ]
        return Response(result)
    except Exception:
        return Response({'error': 'Failed to fetch history'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([AllowAny])
def chat(request):
    try:
        message = request.data.get('message') or ''
        history = request.data.get('history') or []

        if not message:
            return Response({'error': 'Missing message parameter'}, status=status.HTTP_400_BAD_REQUEST)

        contents = [
            {'role': 'user', 'parts': [{'text': CHAT_SYSTEM_PROMPT}]},
            {
                'role': 'model',
                'parts': [
                    {
                        'text': (
                            'Understood. I am the Resume AI Assistant. '
                            'I will help users navigate the site and optimize their resumes.'
                        )
                    }
                ],
            },
        ]

        if isinstance(history, list):
            for item in history:
                if isinstance(item, dict) and item.get('text'):
                    contents.append({
                        'role': 'user' if item.get('sender') == 'user' else 'model',
                        'parts': [{'text': str(item['text'])}],
                    })

        contents.append({'role': 'user', 'parts': [{'text': str(message)}]})
        reply_text = call_gemini(contents)
        return Response({'text': reply_text})
    except Exception as exc:
        return Response(
            {'error': str(exc) or 'An error occurred during chat processing'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
