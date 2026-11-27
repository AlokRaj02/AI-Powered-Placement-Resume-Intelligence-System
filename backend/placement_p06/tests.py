import datetime
import jwt
from django.conf import settings
from django.test import TestCase
from rest_framework.test import APIClient
from analyzer.mongo import clear_test_db, set_test_db
from analyzer.tests import _InMemoryMongoDB
from .models import PlacementDrive, RecruiterAccessLog


def make_student_token(student_id, email):
    return jwt.encode(
        {
            'id': student_id,
            'role': 'user',
            'email': email,
            'name': 'Test Student',
            'exp': datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=1),
        },
        settings.JWT_SECRET,
        algorithm='HS256',
    )


class PlacementP06APITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        set_test_db(_InMemoryMongoDB())

    def tearDown(self):
        clear_test_db()

    def test_role_separation_and_student_self_scope(self):
        # Unauthenticated student profile request is rejected
        unauth = self.client.get('/api/p06/overview/test_stu_1')
        self.assertEqual(unauth.status_code, 401)

        # Student token can access their own profile & sync resume
        stu_token = make_student_token('test_stu_1', 'stu1@university.edu')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {stu_token}')

        res = self.client.get('/api/p06/overview/test_stu_1')
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(len(res.data['evaluations']), 3)

        # Student CANNOT access another student's profile
        other = self.client.get('/api/p06/overview/test_stu_2')
        self.assertEqual(other.status_code, 403)

        # Student CANNOT access company/recruiter register, batch analytics, or create drives
        rec_forbidden = self.client.get('/api/p06/recruiter/students')
        self.assertEqual(rec_forbidden.status_code, 403)
        batch_forbidden = self.client.get('/api/p06/analytics/batch')
        self.assertEqual(batch_forbidden.status_code, 403)
        drive_create_forbidden = self.client.post('/api/p06/drives', {'company_name': 'X', 'role_title': 'Y'}, format='json')
        self.assertEqual(drive_create_forbidden.status_code, 403)

        # Student CAN edit own profile & sync own resume
        upd = self.client.post(
            '/api/p06/profile/test_stu_1',
            {'student_name': 'Test Student', 'cgpa': 8.6, 'department': 'Computer Science', 'skills': {'Java': 90, 'SQL': 85, 'Problem Solving': 88}},
            format='json',
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.data['cgpa'], 8.6)

        sync = self.client.post(
            '/api/p06/profile/test_stu_1/sync-resume',
            {
                'skills_breakdown': [{'name': 'Docker', 'score': 82}],
                'cv_explanations': [{'skill': 'Python', 'description': 'Programming language'}],
            },
            format='json',
        )
        self.assertEqual(sync.status_code, 200)
        self.assertIn('Docker', sync.data['profile']['skills'])

    def test_student_apply_and_what_if(self):
        stu_token = make_student_token('test_stu_2', 'stu2@university.edu')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {stu_token}')

        self.client.get('/api/p06/overview/test_stu_2')
        google = PlacementDrive.objects.get(company_name='Google')

        apply_res = self.client.post(
            '/api/p06/applications/apply',
            {'student_id': 'test_stu_2', 'drive_id': google.id},
            format='json',
        )
        self.assertEqual(apply_res.status_code, 201)
        self.assertEqual(apply_res.data['application']['status'], 'APPLIED')

        # Student cannot apply on behalf of another student
        forged_apply = self.client.post(
            '/api/p06/applications/apply',
            {'student_id': 'test_stu_1', 'drive_id': google.id},
            format='json',
        )
        self.assertEqual(forged_apply.status_code, 403)

        sim = self.client.post(
            '/api/p06/what-if/test_stu_2',
            {'cgpa': 8.5, 'added_skills': ['Python', 'Machine Learning']},
            format='json',
        )
        self.assertEqual(sim.status_code, 200)
        self.assertGreaterEqual(sim.data['newly_unlocked_count'], 1)

    def test_authority_flow_recruiter_override_and_export(self):
        login = self.client.post(
            '/api/p06/admin/login',
            {'email': 'admin@placement.edu', 'password': 'admin123'},
            format='json',
        )
        self.assertEqual(login.status_code, 200)
        token = login.data['token']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        # Authority can access recruiter register & batch analytics
        rec = self.client.get('/api/p06/recruiter/students?eligible_only=true&min_readiness=50')
        self.assertEqual(rec.status_code, 200)
        self.assertGreaterEqual(RecruiterAccessLog.objects.count(), 1)

        create_drive = self.client.post(
            '/api/p06/admin/drives',
            {
                'company_name': 'Atlassian',
                'role_title': 'Backend Engineer',
                'min_cgpa': 8.2,
                'package_lpa': 32.0,
                'eligibility_departments': 'Computer Science',
                'mandatory_skills': 'Java, Docker',
            },
            format='json',
        )
        self.assertEqual(create_drive.status_code, 201)
        drive_id = create_drive.data['drive']['id']

        self.client.get('/api/p06/overview/test_stu_3')
        override = self.client.patch(
            '/api/p06/admin/students/test_stu_3/eligibility',
            {'driveId': drive_id, 'status': 'APPROVED', 'remarks': 'Special waiver'},
            format='json',
        )
        self.assertEqual(override.status_code, 200)

        ev = self.client.get(f'/api/p06/evaluate/test_stu_3/{drive_id}')
        self.assertTrue(ev.data['eligibility']['is_eligible'])

        batch = self.client.get('/api/p06/analytics/batch')
        self.assertEqual(batch.status_code, 200)
        self.assertIn('top_skill_gaps', batch.data)

        csv_res = self.client.get(f'/api/p06/admin/drives/{drive_id}/export')
        self.assertEqual(csv_res.status_code, 200)
        self.assertIn('Student ID,Student Name', csv_res.content.decode('utf-8'))
