import copy
import io
import json
import re
import zipfile
from types import SimpleNamespace
from unittest.mock import patch

from bson import ObjectId
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from .mongo import clear_test_db, set_test_db


class _InMemoryCursor:
    def __init__(self, docs):
        self._docs = docs

    def sort(self, field, direction=1):
        reverse = direction == -1
        self._docs.sort(key=lambda d: d.get(field) or 0, reverse=reverse)
        return self

    def limit(self, n):
        self._docs = self._docs[:n]
        return self

    def __iter__(self):
        return iter(self._docs)


class _InMemoryCollection:
    def __init__(self):
        self.docs = []

    @staticmethod
    def _matches(doc, query):
        if not query:
            return True
        for k, v in query.items():
            if k == '$or':
                if not any(_InMemoryCollection._matches(doc, sub) for sub in v):
                    return False
            elif isinstance(v, dict) and '$regex' in v:
                flags = re.IGNORECASE if 'i' in v.get('$options', '') else 0
                val = doc.get(k)
                if not isinstance(val, str) or not re.search(v['$regex'], val, flags):
                    return False
            else:
                if doc.get(k) != v:
                    return False
        return True

    @staticmethod
    def _apply_projection(doc, projection):
        copied = copy.deepcopy(doc)
        if not projection:
            return copied
        for field, include in projection.items():
            if include == 0:
                copied.pop(field, None)
        return copied

    def find_one(self, query=None, projection=None):
        for doc in self.docs:
            if self._matches(doc, query or {}):
                return self._apply_projection(doc, projection)
        return None

    def find(self, query=None, projection=None):
        matched = [self._apply_projection(d, projection) for d in self.docs if self._matches(d, query or {})]
        return _InMemoryCursor(matched)

    def insert_one(self, doc):
        stored = copy.deepcopy(doc)
        if '_id' not in stored:
            stored['_id'] = ObjectId()
        self.docs.append(stored)
        return SimpleNamespace(inserted_id=stored['_id'])

    def update_one(self, query, update):
        for doc in self.docs:
            if self._matches(doc, query):
                for k, v in update.get('$set', {}).items():
                    doc[k] = v
                for k in update.get('$unset', {}):
                    doc.pop(k, None)
                return SimpleNamespace(matched_count=1, modified_count=1)
        return SimpleNamespace(matched_count=0, modified_count=0)


class _InMemoryMongoDB:
    def __init__(self):
        self._cols = {}

    def __getitem__(self, name):
        if name not in self._cols:
            self._cols[name] = _InMemoryCollection()
        return self._cols[name]


@override_settings(EMAIL_HOST_USER='', EMAIL_HOST_PASSWORD='')
class AnalyzerMongoAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.mock_db = _InMemoryMongoDB()
        set_test_db(self.mock_db)

    def tearDown(self):
        clear_test_db()

    def test_health_check(self):
        res = self.client.get('/')
        self.assertEqual(res.status_code, 200)
        self.assertIn('running successfully', res.data['message'])

    def test_auth_register_login_forgot_reset_and_admin_collections(self):
        # Cannot self-register as admin
        admin_reg = self.client.post(
            '/api/auth/register',
            {
                'username': 'Fake Admin',
                'email': 'fakeadmin@example.com',
                'password': 'secret',
                'phone_number': '1234567890',
                'role': 'admin',
            },
            format='json',
        )
        self.assertEqual(admin_reg.status_code, 403)

        # Register normal student user -> stored in Mongo 'users' with bcrypt hash
        reg = self.client.post(
            '/api/auth/register',
            {
                'username': 'Alice',
                'email': 'alice@example.com',
                'dob': '2001-05-10',
                'password': 'password123',
                'phone_number': '9998887776',
                'role': 'user',
            },
            format='json',
        )
        self.assertEqual(reg.status_code, 201)
        self.assertIn('token', reg.data)
        self.assertEqual(reg.data['role'], 'user')
        stored_user = self.mock_db['users'].find_one({'email': 'alice@example.com'})
        self.assertTrue(stored_user['password'].startswith('$2'))

        # Duplicate email rejected
        dup = self.client.post(
            '/api/auth/register',
            {
                'username': 'Alice2',
                'email': 'alice@example.com',
                'password': 'password123',
                'phone_number': '9998887776',
            },
            format='json',
        )
        self.assertEqual(dup.status_code, 400)

        # Login succeeds
        login = self.client.post(
            '/api/auth/login',
            {'email': 'alice@example.com', 'password': 'password123', 'loginAsRole': 'user'},
            format='json',
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.data['email'], 'alice@example.com')

        # Admin login via /api/auth/login auto-creates Mongo 'admins' doc & returns token
        adm_login = self.client.post(
            '/api/auth/login',
            {'email': 'admin@placement.edu', 'password': 'admin123', 'loginAsRole': 'admin'},
            format='json',
        )
        self.assertEqual(adm_login.status_code, 200)
        self.assertEqual(adm_login.data['role'], 'admin')
        self.assertIsNotNone(self.mock_db['admins'].find_one({'email': 'admin@placement.edu'}))

        # Admin directory & create-admin endpoints use Mongo 'admins'
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {adm_login.data['token']}")
        admins_list = self.client.get('/api/p06/admin/admins-list')
        self.assertEqual(admins_list.status_code, 200)
        self.assertEqual(admins_list.data['total'], 1)
        self.assertIn('_id', admins_list.data['admins'][0])

        create_adm = self.client.post(
            '/api/p06/admin/create-admin',
            {
                'username': 'Coordinator',
                'email': 'coord@placement.edu',
                'password': 'coordpass',
            },
            format='json',
        )
        self.assertEqual(create_adm.status_code, 201)
        self.assertIsNotNone(self.mock_db['admins'].find_one({'email': 'coord@placement.edu'}))
        self.assertIsNotNone(self.mock_db['users'].find_one({'email': 'coord@placement.edu', 'role': 'admin'}))
        self.client.credentials()

        # Forgot & reset password
        forgot = self.client.post('/api/auth/forgot-password', {'email': 'alice@example.com'}, format='json')
        self.assertEqual(forgot.status_code, 200)
        otp = forgot.data.get('demoOtp')
        self.assertTrue(otp)

        reset = self.client.post(
            '/api/auth/reset-password',
            {'email': 'alice@example.com', 'otp': otp, 'newPassword': 'newpassword456'},
            format='json',
        )
        self.assertEqual(reset.status_code, 200)

        relogin = self.client.post(
            '/api/auth/login',
            {'email': 'alice@example.com', 'password': 'newpassword456', 'loginAsRole': 'user'},
            format='json',
        )
        self.assertEqual(relogin.status_code, 200)

    @patch('analyzer.views.call_gemini')
    def test_analyze_text_docx_history_suggest_and_chat(self, mock_gemini):
        reg = self.client.post(
            '/api/auth/register',
            {
                'username': 'Bob',
                'email': 'bob@example.com',
                'password': 'pass1234',
                'phone_number': '1112223334',
            },
            format='json',
        )
        token = reg.data['token']

        # Unauthenticated history rejected
        self.assertEqual(self.client.get('/api/history').status_code, 401)

        mock_gemini.return_value = json.dumps({
            'score': 82,
            'missing_skills': ['Kubernetes'],
            'skills_breakdown': [{'name': 'Python', 'score': 90}],
            'cv_explanations': [{'skill': 'Python', 'description': 'General-purpose language.'}],
            'feedback': {'suggestions': ['Add k8s'], 'ats_tips': ['Quantify impact']},
        })

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        res = self.client.post(
            '/api/analyze',
            {'resume_text': 'Experienced Python & Django engineer.', 'job_description': 'Looking for Python + Kubernetes.'},
            format='json',
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['score'], 82)
        self.assertEqual(len(self.mock_db['analyses'].docs), 1)

        # DOCX upload analyze
        docx_buf = io.BytesIO()
        with zipfile.ZipFile(docx_buf, 'w') as zf:
            zf.writestr(
                'word/document.xml',
                '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
                '<w:body><w:p><w:r><w:t>Bob Resume Python Django</w:t></w:r></w:p></w:body>'
                '</w:document>',
            )
        docx_file = SimpleUploadedFile(
            'resume.docx',
            docx_buf.getvalue(),
            content_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        )
        docx_res = self.client.post(
            '/api/analyze',
            {'resume': docx_file, 'job_description': 'Python Developer'},
            format='multipart',
        )
        self.assertEqual(docx_res.status_code, 200)
        self.assertIn('Bob Resume Python Django', docx_res.data['resume_text'])

        # History returns user's analyses from Mongo 'analyses'
        hist = self.client.get('/api/history')
        self.assertEqual(hist.status_code, 200)
        self.assertEqual(len(hist.data), 2)

        # Optimize suggest
        mock_gemini.return_value = json.dumps({
            'bullet_points': ['Deployed microservices on Kubernetes.', 'Automated CI/CD.', 'Scaled pods.']
        })
        sug = self.client.post(
            '/api/optimize/suggest',
            {
                'resume_text': 'Python engineer',
                'job_description': 'Kubernetes needed',
                'missing_skill': 'Kubernetes',
            },
            format='json',
        )
        self.assertEqual(sug.status_code, 200)
        self.assertEqual(len(sug.data['bullet_points']), 3)

        # Chat
        mock_gemini.return_value = 'Hello! You can upload a PDF or DOCX on the Hub.'
        chat_res = self.client.post(
            '/api/chat',
            {'message': 'How do I use this?', 'history': [{'sender': 'user', 'text': 'Hi'}]},
            format='json',
        )
        self.assertEqual(chat_res.status_code, 200)
        self.assertIn('upload a PDF', chat_res.data['text'])

    @override_settings(EMAIL_HOST_USER='bad@example.com', EMAIL_HOST_PASSWORD='badpassword')
    @patch('analyzer.utils.send_mail', side_effect=RuntimeError('535 BadCredentials'))
    def test_forgot_password_falls_back_when_smtp_fails(self, mock_send_mail):
        self.client.post(
            '/api/auth/register',
            {
                'username': 'ResetUser',
                'email': 'resetuser@example.com',
                'password': 'oldpassword123',
                'phone_number': '1234567890',
            },
            format='json',
        )

        forgot = self.client.post('/api/auth/forgot-password', {'email': 'resetuser@example.com'}, format='json')
        self.assertEqual(forgot.status_code, 200)
        self.assertTrue(forgot.data.get('demoOtp'))
        mock_send_mail.assert_called_once()

        reset = self.client.post(
            '/api/auth/reset-password',
            {'email': 'resetuser@example.com', 'otp': forgot.data['demoOtp'], 'newPassword': 'newpassword789'},
            format='json',
        )
        self.assertEqual(reset.status_code, 200)

        relogin = self.client.post(
            '/api/auth/login',
            {'email': 'resetuser@example.com', 'password': 'newpassword789', 'loginAsRole': 'user'},
            format='json',
        )
        self.assertEqual(relogin.status_code, 200)
