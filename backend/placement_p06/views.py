import csv
import datetime
import io
import re

from django.conf import settings
from django.db.models import Avg
from django.http import HttpResponse
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from analyzer.mongo import (
    admins_col,
    hash_password,
    seed_admin_in_mongo,
    serialize_admin_doc,
    users_col,
    verify_password,
)
from analyzer.utils import create_jwt_token, decode_bearer_token
from .models import (
    DriveApplication,
    EligibilityResult,
    PlacementDrive,
    PreparationPlan,
    ReadinessAnalysis,
    RecruiterAccessLog,
    StudentSkillProfile,
)
from .serializers import (
    DriveApplicationSerializer,
    EligibilityResultSerializer,
    PlacementDriveSerializer,
    PreparationPlanSerializer,
    ReadinessAnalysisSerializer,
    RecruiterAccessLogSerializer,
    StudentSkillProfileSerializer,
)

def get_admin_credentials():
    return (
        getattr(settings, 'ADMIN_EMAIL', 'admin@placement.edu') or 'admin@placement.edu',
        getattr(settings, 'ADMIN_PASSWORD', 'admin123') or 'admin123',
    )


def normalize_skill(skill_str):
    return (skill_str or '').strip().lower()


def parse_list_field(val, default=None):
    if val is None:
        return default if default is not None else []
    if isinstance(val, list):
        return [str(x).strip() for x in val if str(x).strip()]
    if isinstance(val, str):
        return [s.strip() for s in val.split(',') if s.strip()]
    return default if default is not None else []


def verify_admin_request(request):
    decoded, err = decode_bearer_token(request)
    if err == 'missing':
        return None, Response({'error': 'Access denied. Placement Authority authorization token required.'}, status=status.HTTP_401_UNAUTHORIZED)
    if err or not decoded:
        return None, Response({'error': 'Invalid or expired authority session token.'}, status=status.HTTP_401_UNAUTHORIZED)
    if decoded.get('role') != 'admin':
        return None, Response({'error': 'Forbidden. Placement Authority privileges required.'}, status=status.HTTP_403_FORBIDDEN)
    return decoded, None


def verify_student_or_admin(request, target_student_id):
    decoded, err = decode_bearer_token(request)
    if err == 'missing':
        return None, Response({'error': 'Student login required to access personal placement records.'}, status=status.HTTP_401_UNAUTHORIZED)
    if err or not decoded:
        return None, Response({'error': 'Invalid or expired student session token.'}, status=status.HTTP_401_UNAUTHORIZED)
    if decoded.get('role') == 'admin':
        return decoded, None

    token_ids = {
        str(v).strip().lower()
        for v in (decoded.get('id'), decoded.get('_id'), decoded.get('email'))
        if v
    }
    if target_student_id and str(target_student_id).strip().lower() not in token_ids:
        return None, Response(
            {'error': 'Forbidden. Students can only access and manage their own placement profile.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    return decoded, None


DEFAULT_PLACEMENT_DRIVES = [
    # Tech Companies
    {
        'company_name': 'Google',
        'role_title': 'Software Development Engineer (SDE-1)',
        'description': 'Core software engineering position focusing on scalable systems, algorithms, and Java/C++.',
        'eligibility_departments': ['Computer Science', 'Information Technology'],
        'min_cgpa': 7.5,
        'package_lpa': 28.0,
        'mandatory_skills': ['Java', 'SQL', 'Problem Solving'],
        'preferred_skills': ['Spring Boot', 'Distributed Systems', 'Docker'],
    },
    {
        'company_name': 'Amazon',
        'role_title': 'Full Stack Web Developer',
        'description': 'Full stack development role requiring expertise in React, Node.js, and SQL databases.',
        'eligibility_departments': ['Computer Science', 'Information Technology', 'Electronics'],
        'min_cgpa': 7.0,
        'package_lpa': 24.0,
        'mandatory_skills': ['JavaScript', 'React', 'Node.js', 'SQL'],
        'preferred_skills': ['MongoDB', 'AWS', 'TypeScript'],
    },
    {
        'company_name': 'Microsoft',
        'role_title': 'Data & AI Engineer',
        'description': 'Role focusing on SQL database architectures, Python data pipelines, and machine learning models.',
        'eligibility_departments': ['Computer Science', 'Data Science', 'Information Technology'],
        'min_cgpa': 8.0,
        'package_lpa': 30.0,
        'mandatory_skills': ['Python', 'SQL', 'Machine Learning'],
        'preferred_skills': ['PyTorch', 'PowerBI', 'PostgreSQL'],
    },
    {
        'company_name': 'Flipkart',
        'role_title': 'Backend Software Engineer',
        'description': 'Build high-throughput distributed e-commerce microservices, REST APIs, and low-latency caching layers.',
        'eligibility_departments': ['Computer Science', 'Information Technology', 'Electronics'],
        'min_cgpa': 7.0,
        'package_lpa': 22.0,
        'mandatory_skills': ['Java', 'Spring Boot', 'SQL', 'Data Structures'],
        'preferred_skills': ['Kafka', 'Redis', 'Docker', 'Microservices'],
    },
    {
        'company_name': 'Atlassian',
        'role_title': 'Cloud & DevOps Engineer',
        'description': 'Automate CI/CD pipelines, Kubernetes infrastructure, and cloud reliability for global SaaS products.',
        'eligibility_departments': ['Computer Science', 'Information Technology'],
        'min_cgpa': 7.5,
        'package_lpa': 26.0,
        'mandatory_skills': ['AWS', 'Docker', 'Linux', 'Python'],
        'preferred_skills': ['Kubernetes', 'Terraform', 'CI/CD'],
    },
    {
        'company_name': 'TCS',
        'role_title': 'Systems & Application Developer',
        'description': 'Enterprise software development, database engineering, and cloud modernization across global client projects.',
        'eligibility_departments': ['Computer Science', 'Information Technology', 'Electronics', 'Mechanical'],
        'min_cgpa': 6.0,
        'package_lpa': 7.5,
        'mandatory_skills': ['Java', 'Python', 'SQL'],
        'preferred_skills': ['Git', 'REST APIs', 'Problem Solving'],
    },
    {
        'company_name': 'Infosys',
        'role_title': 'Specialist Programmer (Full Stack)',
        'description': 'Design and deliver enterprise web applications using modern JavaScript frameworks and relational databases.',
        'eligibility_departments': ['Computer Science', 'Information Technology', 'Electronics', 'Data Science'],
        'min_cgpa': 6.5,
        'package_lpa': 9.5,
        'mandatory_skills': ['JavaScript', 'React', 'SQL', 'Problem Solving'],
        'preferred_skills': ['Node.js', 'TypeScript', 'AWS'],
    },
    {
        'company_name': 'Razorpay',
        'role_title': 'Frontend & Product Engineer',
        'description': 'Craft responsive fintech checkout experiences, web SDKs, and high-reliability merchant dashboards.',
        'eligibility_departments': ['Computer Science', 'Information Technology'],
        'min_cgpa': 7.0,
        'package_lpa': 18.0,
        'mandatory_skills': ['React', 'JavaScript', 'TypeScript', 'HTML/CSS'],
        'preferred_skills': ['Next.js', 'Redux', 'REST APIs'],
    },
    # Sales & Business Development Companies
    {
        'company_name': 'Salesforce',
        'role_title': 'Associate Solutions & Tech Sales Consultant',
        'description': 'Partner with enterprise clients on CRM product demos, technical discovery, and B2B SaaS sales cycles.',
        'eligibility_departments': ['Computer Science', 'Information Technology', 'Business Administration', 'MBA', 'BBA'],
        'min_cgpa': 6.5,
        'package_lpa': 14.0,
        'mandatory_skills': ['Communication', 'CRM', 'B2B Sales', 'Presentation'],
        'preferred_skills': ['Salesforce', 'Lead Generation', 'Negotiation', 'SQL'],
    },
    {
        'company_name': 'Zoho',
        'role_title': 'Inside Sales & Product Specialist',
        'description': 'Drive inbound SaaS product demos, manage customer onboarding funnels, and close SMB and mid-market deals.',
        'eligibility_departments': ['Computer Science', 'Information Technology', 'Business Administration', 'BBA', 'Commerce'],
        'min_cgpa': 6.0,
        'package_lpa': 8.5,
        'mandatory_skills': ['Communication', 'Inside Sales', 'CRM', 'Client Relationship'],
        'preferred_skills': ['Lead Generation', 'Product Demo', 'Cold Calling'],
    },
    {
        'company_name': 'Freshworks',
        'role_title': 'Business Development Representative (SaaS Sales)',
        'description': 'Qualify inbound and outbound enterprise SaaS leads, conduct discovery calls, and build revenue pipeline.',
        'eligibility_departments': ['Computer Science', 'Information Technology', 'Business Administration', 'MBA', 'BBA', 'Commerce'],
        'min_cgpa': 6.0,
        'package_lpa': 10.0,
        'mandatory_skills': ['B2B Sales', 'Lead Generation', 'Communication', 'Cold Calling'],
        'preferred_skills': ['CRM', 'HubSpot', 'Negotiation'],
    },
    {
        'company_name': 'Paytm',
        'role_title': 'Key Account & Merchant Sales Executive',
        'description': 'Expand merchant acquisition, manage B2B fintech partnerships, and achieve regional revenue targets.',
        'eligibility_departments': ['Business Administration', 'MBA', 'BBA', 'Commerce', 'Computer Science', 'Information Technology'],
        'min_cgpa': 6.0,
        'package_lpa': 7.0,
        'mandatory_skills': ['Field Sales', 'Negotiation', 'Client Relationship', 'Communication'],
        'preferred_skills': ['Account Management', 'Excel', 'Target Achievement'],
    },
    {
        'company_name': 'Zomato',
        'role_title': 'Territory Sales & Growth Manager',
        'description': 'Onboard restaurant partners, negotiate commercial terms, and grow hyperlocal marketplace revenue.',
        'eligibility_departments': ['Business Administration', 'MBA', 'BBA', 'Commerce', 'Computer Science', 'Information Technology', 'Electronics'],
        'min_cgpa': 6.0,
        'package_lpa': 9.0,
        'mandatory_skills': ['B2B Sales', 'Negotiation', 'Account Management', 'Communication'],
        'preferred_skills': ['CRM', 'Data Analysis', 'Excel'],
    },
    {
        'company_name': 'HubSpot',
        'role_title': 'Inbound Sales & Revenue Operations Associate',
        'description': 'Manage inbound revenue pipelines, advise growing businesses on CRM adoption, and close SaaS deals.',
        'eligibility_departments': ['Business Administration', 'MBA', 'BBA', 'Commerce', 'Computer Science', 'Information Technology'],
        'min_cgpa': 6.5,
        'package_lpa': 12.5,
        'mandatory_skills': ['Inbound Sales', 'CRM', 'Communication', 'Lead Generation'],
        'preferred_skills': ['HubSpot', 'Presentation', 'Negotiation'],
    },
]


def ensure_default_seed():
    if PlacementDrive.objects.count() == 0:
        for drive_data in DEFAULT_PLACEMENT_DRIVES:
            PlacementDrive.objects.create(
                **drive_data,
                is_active=True,
                approval_status='APPROVED',
            )
    if not StudentSkillProfile.objects.filter(student_id='demo_student_101').exists():
        StudentSkillProfile.objects.create(
            student_id='demo_student_101',
            student_name='Alok Raj',
            email='alok@example.com',
            department='Computer Science',
            cgpa=8.5,
            skills={'Java': 85, 'SQL': 80, 'Problem Solving': 90, 'React': 75, 'Node.js': 70},
            projects=[{'title': 'AI Resume Analyzer', 'skills': ['Node.js', 'React', 'MongoDB'], 'score': 92}],
            assessments=[{'name': 'DSA Benchmark', 'score': 88}],
            certifications=['AWS Cloud Practitioner'],
        )


def compute_eligibility_gaps(cgpa, department, skills_dict, drive):
    gap_reasons = []
    if cgpa < drive.min_cgpa:
        gap_reasons.append(f"CGPA ({cgpa:.2f}) is below minimum required CGPA ({drive.min_cgpa:.2f})")

    if drive.eligibility_departments:
        dept_match = any(normalize_skill(d) == normalize_skill(department) for d in drive.eligibility_departments)
        if not dept_match:
            gap_reasons.append(
                f"Department '{department}' is not in eligible list: {', '.join(drive.eligibility_departments)}"
            )

    student_skills_lower = {normalize_skill(k): v for k, v in (skills_dict or {}).items()}
    missing_mandatory = []
    for mandatory in (drive.mandatory_skills or []):
        if normalize_skill(mandatory) not in student_skills_lower:
            missing_mandatory.append(mandatory)

    if missing_mandatory:
        gap_reasons.append(f"Missing mandatory skill(s): {', '.join(missing_mandatory)}")

    return gap_reasons, missing_mandatory


def evaluate_student_eligibility(profile, drive):
    gap_reasons, missing_mandatory = compute_eligibility_gaps(
        profile.cgpa, profile.department, profile.skills, drive
    )

    existing = EligibilityResult.objects.filter(student_id=profile.student_id, drive=drive).first()
    if existing and existing.manual_override:
        if existing.override_status == 'APPROVED':
            is_eligible = True
            status_str = 'ELIGIBLE (ADMIN OVERRIDE)'
            gap_reasons = []
        elif existing.override_status == 'REJECTED':
            is_eligible = False
            status_str = 'INELIGIBLE (ADMIN HOLD)'
            if existing.override_remarks:
                gap_reasons = [f"Admin Hold: {existing.override_remarks}"]
        else:
            is_eligible = len(gap_reasons) == 0
            status_str = 'ELIGIBLE' if is_eligible else 'INELIGIBLE'
    else:
        is_eligible = len(gap_reasons) == 0
        status_str = 'ELIGIBLE' if is_eligible else 'INELIGIBLE'

    eligibility_obj, _ = EligibilityResult.objects.update_or_create(
        student_id=profile.student_id,
        drive=drive,
        defaults={
            'is_eligible': is_eligible,
            'status': status_str,
            'gap_reasons': gap_reasons,
        },
    )
    return eligibility_obj, gap_reasons, missing_mandatory


def compute_readiness_metrics(skills_dict, drive):
    student_skills = skills_dict or {}
    student_skills_lower = {normalize_skill(k): (k, v) for k, v in student_skills.items()}

    mandatory = drive.mandatory_skills or []
    preferred = drive.preferred_skills or []

    matched_skills = []
    missing_mandatory = []
    missing_preferred = []

    total_proficiency = 0
    matched_count = 0

    for s in mandatory:
        norm = normalize_skill(s)
        if norm in student_skills_lower:
            orig_name, prof = student_skills_lower[norm]
            matched_skills.append({'name': orig_name, 'type': 'mandatory', 'proficiency': prof})
            total_proficiency += prof
            matched_count += 1
        else:
            missing_mandatory.append(s)

    for s in preferred:
        norm = normalize_skill(s)
        if norm in student_skills_lower:
            orig_name, prof = student_skills_lower[norm]
            matched_skills.append({'name': orig_name, 'type': 'preferred', 'proficiency': prof})
            total_proficiency += prof
            matched_count += 1
        else:
            missing_preferred.append(s)

    mandatory_match_pct = ((len(mandatory) - len(missing_mandatory)) / len(mandatory) * 100) if mandatory else 100.0
    preferred_match_pct = ((len(preferred) - len(missing_preferred)) / len(preferred) * 100) if preferred else 100.0
    avg_proficiency = (total_proficiency / matched_count) if matched_count > 0 else 50.0

    readiness_score = (0.50 * mandatory_match_pct) + (0.25 * preferred_match_pct) + (0.25 * avg_proficiency)
    readiness_score = round(min(100.0, max(0.0, readiness_score)), 1)

    return {
        'readiness_score': readiness_score,
        'skill_match_percentage': round((mandatory_match_pct + preferred_match_pct) / 2, 1),
        'evidence_score': round(avg_proficiency, 1),
        'matched_skills': matched_skills,
        'missing_mandatory_skills': missing_mandatory,
        'missing_preferred_skills': missing_preferred,
    }


def calculate_student_readiness(profile, drive, missing_mandatory_list=None):
    metrics = compute_readiness_metrics(profile.skills, drive)
    readiness_obj, _ = ReadinessAnalysis.objects.update_or_create(
        student_id=profile.student_id,
        drive=drive,
        defaults=metrics,
    )
    return readiness_obj


def generate_preparation_plan(profile, drive, missing_mandatory, missing_preferred):
    steps = []
    projects = []
    resources = []

    if missing_mandatory:
        for index, skill in enumerate(missing_mandatory, 1):
            steps.append({
                'step': index,
                'title': f'Master Core Skill: {skill}',
                'priority': 'HIGH (Mandatory)',
                'description': f'Focus on fundamental concepts, hands-on practice, and problem solving in {skill} for {drive.company_name}.',
                'target_days': 7,
            })
            projects.append({
                'skill': skill,
                'title': f'Build a {skill} Production Mini-Project',
                'description': f'Implement a portfolio project demonstrating {skill} integration, clean architecture, and testing.',
            })
            resources.append({
                'skill': skill,
                'type': 'Documentation & Practice',
                'title': f'{skill} Official Guide & Interview Prep',
                'url': f'https://www.google.com/search?q=learn+{skill}+interview+prep',
            })

    if missing_preferred:
        for index, skill in enumerate(missing_preferred, len(steps) + 1):
            steps.append({
                'step': index,
                'title': f'Explore Preferred Skill: {skill}',
                'priority': 'MEDIUM (Preferred)',
                'description': f'Familiarize yourself with {skill} to boost candidate ranking for {drive.role_title}.',
                'target_days': 4,
            })
            resources.append({
                'skill': skill,
                'type': 'Crash Course',
                'title': f'{skill} Crash Course & Best Practices',
                'url': f'https://www.google.com/search?q={skill}+crash+course',
            })

    if not missing_mandatory and not missing_preferred:
        steps.append({
            'step': 1,
            'title': 'Mock Interview & System Design Practice',
            'priority': 'OPTIMIZATION',
            'description': 'You meet all technical skill requirements! Focus on mock interviews, behavioral prep, and system design.',
            'target_days': 3,
        })
        projects.append({
            'skill': 'System Design',
            'title': f'{drive.company_name} Architecture Case Study',
            'description': 'Prepare 2-minute STAR stories and scalability trade-offs for your top project.',
        })

    prep_obj, _ = PreparationPlan.objects.update_or_create(
        student_id=profile.student_id,
        drive=drive,
        defaults={
            'recommended_steps': steps,
            'recommended_projects': projects,
            'learning_resources': resources,
        },
    )
    return prep_obj


def get_or_create_student_profile(student_id, name_hint=None):
    ensure_default_seed()
    profile, _ = StudentSkillProfile.objects.get_or_create(
        student_id=student_id,
        defaults={
            'student_name': name_hint or 'Student',
            'department': 'Computer Science',
            'cgpa': 8.0,
            'skills': {'Java': 85, 'SQL': 80, 'Problem Solving': 90},
            'projects': [{'title': 'Academic Capstone Project', 'skills': ['Java', 'SQL'], 'score': 85}],
            'assessments': [{'name': 'DSA Benchmark', 'score': 82}],
        },
    )
    return profile


# --- PUBLIC / STUDENT API VIEWS ---

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
def profile_detail(request, student_id):
    _, err = verify_student_or_admin(request, student_id)
    if err:
        return err
    if request.method == 'GET':
        profile = get_or_create_student_profile(student_id, request.query_params.get('name'))
        return Response(StudentSkillProfileSerializer(profile).data)

    data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
    data['student_id'] = student_id
    if 'cgpa' in data:
        try:
            data['cgpa'] = float(data['cgpa'])
        except (TypeError, ValueError):
            return Response({'error': 'CGPA must be a valid number.'}, status=status.HTTP_400_BAD_REQUEST)

    profile = StudentSkillProfile.objects.filter(student_id=student_id).first()
    serializer = (
        StudentSkillProfileSerializer(profile, data=data, partial=True)
        if profile
        else StudentSkillProfileSerializer(data=data)
    )
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_200_OK if profile else status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([AllowAny])
def sync_resume_to_profile(request, student_id):
    _, err = verify_student_or_admin(request, student_id)
    if err:
        return err
    profile = get_or_create_student_profile(student_id, request.data.get('student_name'))
    skills_breakdown = request.data.get('skills_breakdown') or []
    cv_explanations = request.data.get('cv_explanations') or []

    updated_skills = dict(profile.skills or {})
    synced_names = []

    for item in skills_breakdown:
        if isinstance(item, dict) and item.get('name'):
            name = str(item['name']).strip()
            score = int(min(100, max(10, float(item.get('score', 75)))))
            updated_skills[name] = max(int(updated_skills.get(name, 0)), score)
            synced_names.append(name)

    for item in cv_explanations:
        if isinstance(item, dict) and item.get('skill'):
            skill_name = str(item['skill']).strip()
            if skill_name and skill_name not in updated_skills:
                updated_skills[skill_name] = 75
                synced_names.append(skill_name)

    if request.data.get('student_name'):
        profile.student_name = str(request.data['student_name']).strip()
    if request.data.get('department'):
        profile.department = str(request.data['department']).strip()
    if request.data.get('cgpa') is not None:
        try:
            profile.cgpa = float(request.data['cgpa'])
        except (TypeError, ValueError):
            pass

    profile.skills = updated_skills
    profile.save()

    return Response({
        'message': f'Synced {len(set(synced_names))} skills from latest resume analysis.',
        'synced_skills': sorted(set(synced_names)),
        'profile': StudentSkillProfileSerializer(profile).data,
    })


@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
def placement_drives(request):
    ensure_default_seed()
    if request.method == 'GET':
        query = request.query_params.get('q', '').strip().lower()
        drives = PlacementDrive.objects.filter(is_active=True).exclude(approval_status='REJECTED')
        if query:
            matching_ids = [
                d.id
                for d in drives
                if query in d.company_name.lower()
                or query in d.role_title.lower()
                or query in (d.description or '').lower()
                or any(query in s.lower() for s in (d.mandatory_skills or []))
                or any(query in s.lower() for s in (d.preferred_skills or []))
            ]
            drives = drives.filter(id__in=matching_ids)
        serializer = PlacementDriveSerializer(drives, many=True)
        return Response(serializer.data)

    _, err = verify_admin_request(request)
    if err:
        return err
    serializer = PlacementDriveSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([AllowAny])
def evaluate_drive_readiness(request, student_id, drive_id):
    _, err = verify_student_or_admin(request, student_id)
    if err:
        return err
    ensure_default_seed()
    try:
        drive = PlacementDrive.objects.get(id=drive_id)
    except PlacementDrive.DoesNotExist:
        return Response({'error': 'Placement drive not found'}, status=status.HTTP_404_NOT_FOUND)

    if drive.approval_status == 'REJECTED':
        return Response({'error': 'Placement drive not found or has been withdrawn.'}, status=status.HTTP_404_NOT_FOUND)

    profile = get_or_create_student_profile(student_id, request.query_params.get('name'))
    eligibility_obj, _, missing_mandatory = evaluate_student_eligibility(profile, drive)
    readiness_obj = calculate_student_readiness(profile, drive, missing_mandatory)
    prep_obj = generate_preparation_plan(
        profile, drive, readiness_obj.missing_mandatory_skills, readiness_obj.missing_preferred_skills
    )
    app_obj = DriveApplication.objects.filter(student_id=student_id, drive=drive).first()

    return Response({
        'student_id': student_id,
        'drive': PlacementDriveSerializer(drive).data,
        'profile': StudentSkillProfileSerializer(profile).data,
        'eligibility': EligibilityResultSerializer(eligibility_obj).data,
        'readiness': ReadinessAnalysisSerializer(readiness_obj).data,
        'preparation_plan': PreparationPlanSerializer(prep_obj).data,
        'application': DriveApplicationSerializer(app_obj).data if app_obj else None,
    })


@api_view(['GET'])
@permission_classes([AllowAny])
def student_overview(request, student_id):
    _, err = verify_student_or_admin(request, student_id)
    if err:
        return err
    ensure_default_seed()
    profile = get_or_create_student_profile(student_id, request.query_params.get('name'))
    drives = PlacementDrive.objects.filter(is_active=True).exclude(approval_status='REJECTED')
    apps_by_drive = {
        a.drive_id: DriveApplicationSerializer(a).data
        for a in DriveApplication.objects.filter(student_id=student_id)
    }

    evaluations = []
    for drive in drives:
        eligibility_obj, _, missing_mandatory = evaluate_student_eligibility(profile, drive)
        readiness_obj = calculate_student_readiness(profile, drive, missing_mandatory)
        evaluations.append({
            'drive': PlacementDriveSerializer(drive).data,
            'eligibility': EligibilityResultSerializer(eligibility_obj).data,
            'readiness': ReadinessAnalysisSerializer(readiness_obj).data,
            'application': apps_by_drive.get(drive.id),
        })

    return Response({
        'profile': StudentSkillProfileSerializer(profile).data,
        'evaluations': evaluations,
    })


@api_view(['POST'])
@permission_classes([AllowAny])
def apply_to_drive(request):
    ensure_default_seed()
    student_id = request.data.get('student_id')
    drive_id = request.data.get('drive_id')
    notes = request.data.get('notes', '')

    if not student_id or not drive_id:
        return Response({'error': 'student_id and drive_id are required.'}, status=status.HTTP_400_BAD_REQUEST)

    _, err = verify_student_or_admin(request, student_id)
    if err:
        return err

    try:
        drive = PlacementDrive.objects.get(id=drive_id, is_active=True)
    except PlacementDrive.DoesNotExist:
        return Response({'error': 'Active placement drive not found.'}, status=status.HTTP_404_NOT_FOUND)

    if drive.approval_status == 'REJECTED':
        return Response({'error': 'This placement drive is closed.'}, status=status.HTTP_400_BAD_REQUEST)

    profile = get_or_create_student_profile(student_id)
    eligibility_obj, gap_reasons, _ = evaluate_student_eligibility(profile, drive)
    if not eligibility_obj.is_eligible:
        return Response(
            {'error': 'You are not eligible for this drive yet.', 'gap_reasons': gap_reasons},
            status=status.HTTP_400_BAD_REQUEST,
        )

    app_obj, created = DriveApplication.objects.get_or_create(
        student_id=student_id,
        drive=drive,
        defaults={'status': 'APPLIED', 'notes': notes},
    )
    if not created:
        return Response({
            'message': f'Already applied to {drive.company_name} ({app_obj.status}).',
            'application': DriveApplicationSerializer(app_obj).data,
        }, status=status.HTTP_200_OK)

    return Response({
        'message': f'Successfully applied to {drive.company_name} — {drive.role_title}!',
        'application': DriveApplicationSerializer(app_obj).data,
    }, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([AllowAny])
def student_applications(request, student_id):
    _, err = verify_student_or_admin(request, student_id)
    if err:
        return err
    apps = DriveApplication.objects.filter(student_id=student_id).order_by('-applied_at')
    return Response({
        'student_id': student_id,
        'applications': DriveApplicationSerializer(apps, many=True).data,
    })


@api_view(['POST'])
@permission_classes([AllowAny])
def what_if_simulator(request, student_id):
    _, err = verify_student_or_admin(request, student_id)
    if err:
        return err
    ensure_default_seed()
    profile = get_or_create_student_profile(student_id)

    try:
        hyp_cgpa = float(request.data.get('cgpa', profile.cgpa))
    except (TypeError, ValueError):
        hyp_cgpa = profile.cgpa
    hyp_dept = (request.data.get('department') or profile.department).strip()
    added_skills = parse_list_field(request.data.get('added_skills'), [])

    hyp_skills = dict(profile.skills or {})
    for s in added_skills:
        if s not in hyp_skills:
            hyp_skills[s] = 80

    drives = PlacementDrive.objects.filter(is_active=True).exclude(approval_status='REJECTED')
    results = []
    newly_unlocked = 0

    for drive in drives:
        cur_gaps, _ = compute_eligibility_gaps(profile.cgpa, profile.department, profile.skills, drive)
        cur_eligible = len(cur_gaps) == 0
        cur_readiness = compute_readiness_metrics(profile.skills, drive)['readiness_score']

        sim_gaps, _ = compute_eligibility_gaps(hyp_cgpa, hyp_dept, hyp_skills, drive)
        sim_eligible = len(sim_gaps) == 0
        sim_readiness = compute_readiness_metrics(hyp_skills, drive)['readiness_score']

        unlocked = (not cur_eligible) and sim_eligible
        if unlocked:
            newly_unlocked += 1

        results.append({
            'drive_id': drive.id,
            'company_name': drive.company_name,
            'role_title': drive.role_title,
            'current_eligible': cur_eligible,
            'simulated_eligible': sim_eligible,
            'newly_unlocked': unlocked,
            'current_readiness': cur_readiness,
            'simulated_readiness': sim_readiness,
            'remaining_gaps': sim_gaps,
        })

    return Response({
        'student_id': student_id,
        'simulated_cgpa': hyp_cgpa,
        'simulated_department': hyp_dept,
        'added_skills': added_skills,
        'newly_unlocked_count': newly_unlocked,
        'simulations': results,
    })


@api_view(['GET'])
@permission_classes([AllowAny])
def recruiter_student_list(request):
    _, err = verify_admin_request(request)
    if err:
        return err
    ensure_default_seed()
    recruiter_id = request.headers.get('X-Recruiter-ID', request.query_params.get('recruiter_id', 'recruiter_demo'))
    recruiter_email = request.headers.get('X-Recruiter-Email', request.query_params.get('recruiter_email', 'recruiter@company.com'))

    drive_id = request.query_params.get('drive_id')
    department_filter = request.query_params.get('department', '').strip().lower()
    eligible_only = request.query_params.get('eligible_only', '').lower() == 'true'
    try:
        min_readiness = float(request.query_params.get('min_readiness', 0) or 0)
    except ValueError:
        min_readiness = 0.0
    try:
        min_cgpa = float(request.query_params.get('min_cgpa', 0) or 0)
    except ValueError:
        min_cgpa = 0.0

    drive = None
    if drive_id:
        drive = PlacementDrive.objects.filter(id=drive_id).first()

    RecruiterAccessLog.objects.create(
        recruiter_id=recruiter_id,
        recruiter_email=recruiter_email,
        student_id='BATCH_QUERY',
        action=f"VIEW_READINESS_BATCH_DRIVE_{drive_id if drive_id else 'ALL'}",
        drive=drive,
    )

    profiles = StudentSkillProfile.objects.all()
    if department_filter:
        profiles = [p for p in profiles if department_filter in p.department.lower()]
    if min_cgpa > 0:
        profiles = [p for p in profiles if p.cgpa >= min_cgpa]

    active_drives = [drive] if drive else list(PlacementDrive.objects.filter(is_active=True).exclude(approval_status='REJECTED'))

    results = []
    for p in profiles:
        readiness_records = []
        any_eligible = False
        max_readiness = 0.0
        for d in active_drives:
            elig_obj, _, missing_m = evaluate_student_eligibility(p, d)
            r_obj = calculate_student_readiness(p, d, missing_m)
            if elig_obj.is_eligible:
                any_eligible = True
            max_readiness = max(max_readiness, r_obj.readiness_score)
            readiness_records.append(ReadinessAnalysisSerializer(r_obj).data)

        if eligible_only and not any_eligible:
            continue
        if min_readiness > 0 and max_readiness < min_readiness:
            continue

        results.append({
            'student': StudentSkillProfileSerializer(p).data,
            'readiness_records': readiness_records,
            'max_readiness': max_readiness,
            'any_eligible': any_eligible,
        })

    return Response({
        'recruiter_logged': recruiter_email,
        'candidates': results,
    })


@api_view(['GET'])
@permission_classes([AllowAny])
def drive_analytics(request, drive_id):
    _, err = verify_admin_request(request)
    if err:
        return err
    try:
        drive = PlacementDrive.objects.get(id=drive_id)
    except PlacementDrive.DoesNotExist:
        return Response({'error': 'Drive not found'}, status=status.HTTP_404_NOT_FOUND)

    for p in StudentSkillProfile.objects.all():
        _, _, missing_m = evaluate_student_eligibility(p, drive)
        calculate_student_readiness(p, drive, missing_m)

    total_evals = EligibilityResult.objects.filter(drive=drive).count()
    eligible_count = EligibilityResult.objects.filter(drive=drive, is_eligible=True).count()
    ineligible_count = total_evals - eligible_count
    avg_readiness = ReadinessAnalysis.objects.filter(drive=drive).aggregate(Avg('readiness_score'))['readiness_score__avg'] or 0.0
    applied_count = DriveApplication.objects.filter(drive=drive).count()
    shortlisted_count = DriveApplication.objects.filter(drive=drive, status__in=['SHORTLISTED', 'ONLINE_TEST', 'INTERVIEW', 'SELECTED']).count()

    return Response({
        'drive': PlacementDriveSerializer(drive).data,
        'metrics': {
            'total_candidates': total_evals,
            'eligible_candidates': eligible_count,
            'ineligible_candidates': ineligible_count,
            'eligibility_rate_pct': round((eligible_count / total_evals * 100), 1) if total_evals > 0 else 0.0,
            'average_readiness_score': round(avg_readiness, 1),
            'applied_count': applied_count,
            'shortlisted_count': shortlisted_count,
        },
    })


@api_view(['GET'])
@permission_classes([AllowAny])
def batch_analytics(request):
    _, err = verify_admin_request(request)
    if err:
        return err
    ensure_default_seed()
    profiles = list(StudentSkillProfile.objects.all())
    drives = list(PlacementDrive.objects.filter(is_active=True).exclude(approval_status='REJECTED'))

    missing_skill_counts = {}
    total_pairs = 0
    eligible_pairs = 0
    readiness_sum = 0.0

    for p in profiles:
        for d in drives:
            total_pairs += 1
            elig, _, missing_m = evaluate_student_eligibility(p, d)
            r_obj = calculate_student_readiness(p, d, missing_m)
            if elig.is_eligible:
                eligible_pairs += 1
            readiness_sum += r_obj.readiness_score
            for skill in (r_obj.missing_mandatory_skills or []):
                missing_skill_counts[skill] = missing_skill_counts.get(skill, 0) + 1

    top_skill_gaps = [
        {'skill': k, 'missing_count': v}
        for k, v in sorted(missing_skill_counts.items(), key=lambda x: x[1], reverse=True)[:6]
    ]
    avg_package = (sum(d.package_lpa for d in drives) / len(drives)) if drives else 0.0

    return Response({
        'total_students': len(profiles),
        'active_drives': len(drives),
        'total_applications': DriveApplication.objects.count(),
        'selected_count': DriveApplication.objects.filter(status='SELECTED').count(),
        'avg_package_lpa': round(avg_package, 1),
        'overall_eligibility_rate_pct': round((eligible_pairs / total_pairs * 100), 1) if total_pairs else 0.0,
        'avg_readiness_score': round((readiness_sum / total_pairs), 1) if total_pairs else 0.0,
        'top_skill_gaps': top_skill_gaps,
    })


@api_view(['POST'])
@permission_classes([AllowAny])
def seed_demo_data(request):
    ensure_default_seed()
    drives = PlacementDrive.objects.all()
    return Response({
        'message': 'Demo placement drives and student profile seeded successfully!',
        'drives_created': [d.company_name for d in drives],
    })


# --- ADMIN EXCLUSIVE API VIEWS ---

@api_view(['POST'])
@permission_classes([AllowAny])
def admin_login(request):
    identifier = (request.data.get('email') or request.data.get('username') or '').strip().lower()
    password = (request.data.get('password') or '').strip()
    admin_email, admin_password = get_admin_credentials()
    now = datetime.datetime.now(datetime.timezone.utc)

    try:
        admins = admins_col()
        users = users_col()
        name_regex = {'$regex': f'^{re.escape(identifier)}$', '$options': 'i'}

        db_admin = admins.find_one({'$or': [{'email': identifier}, {'username': name_regex}]})
        is_from_admins = db_admin is not None
        if not db_admin:
            db_admin = users.find_one({'$or': [{'email': identifier}, {'username': name_regex}], 'role': 'admin'})

        if db_admin and (
            db_admin.get('password') == password
            or verify_password(password, db_admin.get('password', ''))
        ):
            if is_from_admins:
                admins.update_one({'_id': db_admin['_id']}, {'$set': {'last_login': now, 'updatedAt': now}})
            admin_id = str(db_admin['_id'])
            token = create_jwt_token(
                admin_id,
                'admin',
                db_admin['email'],
                db_admin.get('username', 'Placement Officer'),
                expires_days=7,
            )
            return Response({
                'message': 'Admin authenticated successfully via MongoDB Atlas Admins collection',
                'token': token,
                'role': 'admin',
                'admin': {
                    'id': admin_id,
                    '_id': admin_id,
                    'name': db_admin.get('username', 'Placement Officer'),
                    'username': db_admin.get('username', 'Placement Officer'),
                    'email': db_admin['email'],
                    'role': 'Super Admin',
                    'designation': db_admin.get('designation') or 'Placement Officer',
                },
            })
    except Exception:
        pass

    if identifier in (admin_email.lower(), 'admin', 'admin@placement.edu') and password == admin_password:
        token = create_jwt_token(
            'admin_root',
            'admin',
            admin_email,
            'Placement Officer',
            expires_days=7,
        )
        return Response({
            'message': 'Admin authenticated successfully',
            'token': token,
            'role': 'admin',
            'admin': {'name': 'Placement Officer', 'email': admin_email, 'role': 'Super Admin'},
        })

    return Response({'error': 'Invalid admin credentials. Use admin@placement.edu / admin123'}, status=status.HTTP_401_UNAUTHORIZED)


@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
def admin_drives(request):
    _, err = verify_admin_request(request)
    if err:
        return err
    ensure_default_seed()

    if request.method == 'GET':
        drives = PlacementDrive.objects.all().order_by('-id')
        return Response(PlacementDriveSerializer(drives, many=True).data)

    company_name = (request.data.get('company_name') or '').strip()
    role_title = (request.data.get('role_title') or '').strip()
    min_cgpa = request.data.get('min_cgpa')
    if not company_name or not role_title or min_cgpa is None:
        return Response({'error': 'Company name, role title, and minimum CGPA are required.'}, status=status.HTTP_400_BAD_REQUEST)

    drive = PlacementDrive.objects.create(
        company_name=company_name,
        role_title=role_title,
        description=(request.data.get('description') or 'On-campus recruitment drive.').strip(),
        eligibility_departments=parse_list_field(request.data.get('eligibility_departments'), ['Computer Science', 'Information Technology']),
        min_cgpa=float(min_cgpa or 7.0),
        package_lpa=float(request.data.get('package_lpa') or 12.0),
        mandatory_skills=parse_list_field(request.data.get('mandatory_skills'), []),
        preferred_skills=parse_list_field(request.data.get('preferred_skills'), []),
        drive_date=request.data.get('drive_date') or None,
        application_deadline=request.data.get('application_deadline') or None,
        is_active=True,
        approval_status='APPROVED',
    )
    return Response({'message': 'Drive added successfully', 'drive': PlacementDriveSerializer(drive).data}, status=status.HTTP_201_CREATED)


@api_view(['PUT', 'DELETE'])
@permission_classes([AllowAny])
def admin_drive_detail(request, drive_id):
    _, err = verify_admin_request(request)
    if err:
        return err

    try:
        drive = PlacementDrive.objects.get(id=drive_id)
    except PlacementDrive.DoesNotExist:
        return Response({'error': 'Placement drive not found'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'DELETE':
        data = PlacementDriveSerializer(drive).data
        drive.delete()
        return Response({'message': 'Drive deleted successfully', 'deleted': data})

    for field in ('company_name', 'role_title', 'description', 'approval_status'):
        if field in request.data and request.data[field] is not None:
            setattr(drive, field, str(request.data[field]).strip())
    if 'min_cgpa' in request.data and request.data['min_cgpa'] is not None:
        drive.min_cgpa = float(request.data['min_cgpa'])
    if 'package_lpa' in request.data and request.data['package_lpa'] is not None:
        drive.package_lpa = float(request.data['package_lpa'])
    if 'eligibility_departments' in request.data:
        drive.eligibility_departments = parse_list_field(request.data['eligibility_departments'], drive.eligibility_departments)
    if 'mandatory_skills' in request.data:
        drive.mandatory_skills = parse_list_field(request.data['mandatory_skills'], drive.mandatory_skills)
    if 'preferred_skills' in request.data:
        drive.preferred_skills = parse_list_field(request.data['preferred_skills'], drive.preferred_skills)
    if request.data.get('drive_date'):
        drive.drive_date = request.data['drive_date']
    if 'is_active' in request.data:
        drive.is_active = bool(request.data['is_active'])

    drive.save()
    return Response({'message': 'Drive updated successfully', 'drive': PlacementDriveSerializer(drive).data})


@api_view(['PATCH'])
@permission_classes([AllowAny])
def admin_drive_status(request, drive_id):
    _, err = verify_admin_request(request)
    if err:
        return err

    try:
        drive = PlacementDrive.objects.get(id=drive_id)
    except PlacementDrive.DoesNotExist:
        return Response({'error': 'Placement drive not found'}, status=status.HTTP_404_NOT_FOUND)

    approval_status = request.data.get('approval_status')
    if approval_status:
        drive.approval_status = approval_status
        drive.is_active = approval_status != 'REJECTED'
    if 'is_active' in request.data:
        drive.is_active = bool(request.data['is_active'])
    drive.save()

    return Response({'message': f'Drive status updated to {drive.approval_status}', 'drive': PlacementDriveSerializer(drive).data})


@api_view(['GET'])
@permission_classes([AllowAny])
def admin_students(request):
    _, err = verify_admin_request(request)
    if err:
        return err
    ensure_default_seed()

    drive_id = request.query_params.get('drive_id')
    all_drives = list(PlacementDrive.objects.all().order_by('-id'))
    target_drives = [d for d in all_drives if str(d.id) == str(drive_id)] if drive_id else all_drives

    students_out = []
    for student in StudentSkillProfile.objects.all():
        apps_map = {a.drive_id: a for a in DriveApplication.objects.filter(student_id=student.student_id)}
        drive_records = []
        for d in target_drives:
            elig_obj, _, missing_m = evaluate_student_eligibility(student, d)
            readiness_obj = calculate_student_readiness(student, d, missing_m)
            app_obj = apps_map.get(d.id)
            override_info = (
                {
                    'status': elig_obj.override_status,
                    'remarks': elig_obj.override_remarks,
                    'admin_officer': elig_obj.override_by,
                }
                if elig_obj.manual_override
                else None
            )
            drive_records.append({
                'drive_id': d.id,
                'drive_company': d.company_name,
                'drive_role': d.role_title,
                'eligibility': EligibilityResultSerializer(elig_obj).data,
                'readiness': ReadinessAnalysisSerializer(readiness_obj).data,
                'admin_override': override_info,
                'application': DriveApplicationSerializer(app_obj).data if app_obj else None,
            })

        students_out.append({
            'profile': StudentSkillProfileSerializer(student).data,
            'drives': drive_records,
        })

    return Response({
        'total_students': len(students_out),
        'students': students_out,
        'drives': [{'id': d.id, 'company': d.company_name, 'role': d.role_title} for d in all_drives],
    })


@api_view(['PATCH'])
@permission_classes([AllowAny])
def admin_override_eligibility(request, student_id):
    decoded, err = verify_admin_request(request)
    if err:
        return err

    drive_id = request.data.get('driveId')
    override_status = request.data.get('status')
    remarks = request.data.get('remarks', '')
    if not drive_id or not override_status:
        return Response({'error': 'Drive ID and status (APPROVED, REJECTED, RESET) are required.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        drive = PlacementDrive.objects.get(id=drive_id)
    except PlacementDrive.DoesNotExist:
        return Response({'error': 'Drive not found'}, status=status.HTTP_404_NOT_FOUND)

    profile = get_or_create_student_profile(student_id)
    elig_obj, _, _ = evaluate_student_eligibility(profile, drive)

    if override_status == 'RESET':
        elig_obj.manual_override = False
        elig_obj.override_status = ''
        elig_obj.override_remarks = ''
        elig_obj.override_by = ''
        elig_obj.save()
        elig_obj, _, _ = evaluate_student_eligibility(profile, drive)
        return Response({'message': f'Reset eligibility for student {student_id}.', 'override': None})

    admin_email, _ = get_admin_credentials()
    elig_obj.manual_override = True
    elig_obj.override_status = override_status
    elig_obj.override_remarks = remarks or ('Approved by Placement Officer override.' if override_status == 'APPROVED' else 'Rejected by Placement Cell policy.')
    elig_obj.override_by = decoded.get('email', admin_email)
    elig_obj.save()
    elig_obj, _, _ = evaluate_student_eligibility(profile, drive)

    return Response({
        'message': f'Student {student_id} manually {override_status} for drive #{drive_id}.',
        'override': {
            'status': elig_obj.override_status,
            'remarks': elig_obj.override_remarks,
            'admin_officer': elig_obj.override_by,
        },
    })


@api_view(['GET'])
@permission_classes([AllowAny])
def admin_applications(request):
    _, err = verify_admin_request(request)
    if err:
        return err
    drive_id = request.query_params.get('drive_id')
    qs = DriveApplication.objects.all().order_by('-updated_at')
    if drive_id:
        qs = qs.filter(drive_id=drive_id)
    profiles = {p.student_id: p for p in StudentSkillProfile.objects.all()}
    apps = []
    for a in qs:
        p = profiles.get(a.student_id)
        item = DriveApplicationSerializer(a).data
        item['student_name'] = p.student_name if p else a.student_id
        item['department'] = p.department if p else 'N/A'
        item['cgpa'] = p.cgpa if p else 0.0
        apps.append(item)
    return Response({'applications': apps})


@api_view(['PATCH'])
@permission_classes([AllowAny])
def admin_update_application(request, app_id):
    _, err = verify_admin_request(request)
    if err:
        return err
    try:
        app_obj = DriveApplication.objects.get(id=app_id)
    except DriveApplication.DoesNotExist:
        return Response({'error': 'Application not found'}, status=status.HTTP_404_NOT_FOUND)

    new_status = request.data.get('status')
    if new_status:
        app_obj.status = new_status
    if 'notes' in request.data:
        app_obj.notes = request.data['notes']
    app_obj.save()
    return Response({'message': f'Application status updated to {app_obj.status}', 'application': DriveApplicationSerializer(app_obj).data})


@api_view(['GET'])
@permission_classes([AllowAny])
def admin_audit_logs(request):
    _, err = verify_admin_request(request)
    if err:
        return err
    logs = RecruiterAccessLog.objects.all().order_by('-timestamp')[:50]
    return Response({'logs': RecruiterAccessLogSerializer(logs, many=True).data})


@api_view(['GET'])
@permission_classes([AllowAny])
def admin_export_drive_csv(request, drive_id):
    _, err = verify_admin_request(request)
    if err:
        return err
    try:
        drive = PlacementDrive.objects.get(id=drive_id)
    except PlacementDrive.DoesNotExist:
        return Response({'error': 'Drive not found'}, status=status.HTTP_404_NOT_FOUND)

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['Student ID', 'Student Name', 'Email', 'Department', 'CGPA', 'Eligibility Status', 'Readiness Score (%)', 'Application Status'])

    for p in StudentSkillProfile.objects.all():
        elig, _, missing_m = evaluate_student_eligibility(p, drive)
        readiness = calculate_student_readiness(p, drive, missing_m)
        app_obj = DriveApplication.objects.filter(student_id=p.student_id, drive=drive).first()
        writer.writerow([
            p.student_id,
            p.student_name,
            p.email or '',
            p.department,
            p.cgpa,
            elig.status,
            readiness.readiness_score,
            app_obj.status if app_obj else 'NOT_APPLIED',
        ])

    response = HttpResponse(output.getvalue(), content_type='text/csv')
    response['Content-Disposition'] = f'attachment; filename="{drive.company_name.lower()}_candidates.csv"'
    return response


@api_view(['GET'])
@permission_classes([AllowAny])
def admin_admins_list(request):
    _, err = verify_admin_request(request)
    if err:
        return err

    admin_email, _ = get_admin_credentials()
    try:
        admins = list(admins_col().find({}, {'password': 0, 'resetOtp': 0, 'otpExpiry': 0}).sort('createdAt', -1))
        if not admins:
            seed_admin_in_mongo()
            admins = list(admins_col().find({}, {'password': 0, 'resetOtp': 0, 'otpExpiry': 0}).sort('createdAt', -1))
        serialized = [serialize_admin_doc(a) for a in admins]
        return Response({'success': True, 'total': len(serialized), 'admins': serialized})
    except Exception:
        return Response({
            'success': True,
            'total': 1,
            'admins': [{
                '_id': 'default_admin',
                'email': admin_email,
                'username': 'Placement Super Admin',
                'role': 'admin',
                'designation': 'Head Placement Officer',
                'department': 'Training & Placement Cell',
                'phone_number': '+91-9876543210',
            }],
        })


@api_view(['POST'])
@permission_classes([AllowAny])
def admin_create_admin(request):
    _, err = verify_admin_request(request)
    if err:
        return err

    email = (request.data.get('email') or '').strip().lower()
    username = (request.data.get('username') or '').strip()
    password = request.data.get('password') or ''
    if not email or not username or not password:
        return Response({'error': 'Username, email, and password are required.'}, status=status.HTTP_400_BAD_REQUEST)

    admins = admins_col()
    users = users_col()

    if admins.find_one({'email': email}):
        return Response({'error': f'Administrator with email {email} already exists in database.'}, status=status.HTTP_400_BAD_REQUEST)

    now = datetime.datetime.now(datetime.timezone.utc)
    hashed_pw = hash_password(password)
    designation = (request.data.get('designation') or 'Placement Coordinator').strip()
    department = (request.data.get('department') or 'Training & Placement Cell').strip()
    phone_number = (request.data.get('phone_number') or '+91-9876543210').strip()

    doc = {
        'email': email,
        'username': username,
        'password': hashed_pw,
        'role': 'admin',
        'designation': designation,
        'department': department,
        'phone_number': phone_number,
        'permissions': ['manage_drives', 'manage_students', 'manage_eligibility'],
        'last_login': now,
        'createdAt': now,
        'updatedAt': now,
    }
    res_ins = admins.insert_one(doc)
    doc['_id'] = res_ins.inserted_id

    if not users.find_one({'email': email}):
        users.insert_one({
            'email': email,
            'username': username,
            'password': hashed_pw,
            'role': 'admin',
            'dob': datetime.datetime(1990, 1, 1, tzinfo=datetime.timezone.utc),
            'phone_number': phone_number,
            'createdAt': now,
            'updatedAt': now,
        })

    return Response(
        {
            'message': 'New administrator created successfully in MongoDB!',
            'admin': {
                '_id': str(doc['_id']),
                'email': email,
                'username': username,
                'role': 'admin',
                'designation': designation,
                'department': department,
            },
        },
        status=status.HTTP_201_CREATED,
    )
