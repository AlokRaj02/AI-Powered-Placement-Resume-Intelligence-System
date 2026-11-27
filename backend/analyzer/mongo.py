import datetime
import threading
from urllib.parse import urlparse

import bcrypt
from bson import ObjectId
from django.conf import settings
from django.contrib.auth.hashers import check_password as django_check_password
from pymongo import MongoClient

_lock = threading.Lock()
_client = None
_test_db = None


def set_test_db(db):
    """Inject an in-memory/mock database object for unit testing."""
    global _test_db
    _test_db = db


def clear_test_db():
    global _test_db
    _test_db = None


def _extract_db_name(uri: str) -> str:
    parsed = urlparse(uri)
    path = (parsed.path or '').lstrip('/')
    if path:
        return path.split('/')[0]
    return 'resume_analyzer'


def get_mongo_client() -> MongoClient:
    global _client
    if _client is None:
        with _lock:
            if _client is None:
                uri = getattr(settings, 'MONGODB_URI', '') or 'mongodb://127.0.0.1:27017/resume_analyzer'
                _client = MongoClient(uri, serverSelectionTimeoutMS=5000)
    return _client


def get_db():
    if _test_db is not None:
        return _test_db
    uri = getattr(settings, 'MONGODB_URI', '') or 'mongodb://127.0.0.1:27017/resume_analyzer'
    client = get_mongo_client()
    db_name = _extract_db_name(uri)
    return client[db_name]


def users_col():
    return get_db()['users']


def admins_col():
    return get_db()['admins']


def analyses_col():
    return get_db()['analyses']


def to_object_id(val):
    if isinstance(val, ObjectId):
        return val
    if val and isinstance(val, str) and ObjectId.is_valid(val):
        return ObjectId(val)
    return None


def hash_password(plain_password: str) -> str:
    """Hash password with bcrypt (cost 10) for full compatibility with existing Atlas bcryptjs hashes."""
    return bcrypt.hashpw(plain_password.encode('utf-8'), bcrypt.gensalt(rounds=10)).decode('utf-8')


def verify_password(plain_password: str, stored_hash: str) -> bool:
    """Verify bcrypt ($2a$/$2b$/$2y$) or Django PBKDF2 password hashes."""
    if not plain_password or not stored_hash:
        return False
    if stored_hash.startswith('$2'):
        try:
            return bcrypt.checkpw(plain_password.encode('utf-8'), stored_hash.encode('utf-8'))
        except ValueError:
            return False
    return django_check_password(plain_password, stored_hash)


def serialize_admin_doc(doc: dict) -> dict:
    if not doc:
        return {}
    out = {}
    for k, v in doc.items():
        if k in ('password', 'resetOtp', 'otpExpiry'):
            continue
        if isinstance(v, ObjectId):
            out[k] = str(v)
        elif isinstance(v, datetime.datetime):
            out[k] = v.isoformat()
        else:
            out[k] = v
    if '_id' in out:
        out['id'] = out['_id']
    return out


def seed_admin_in_mongo():
    """Ensure default Placement Super Admin exists in MongoDB 'admins' and 'users' collections."""
    admin_email = (getattr(settings, 'ADMIN_EMAIL', 'admin@placement.edu') or 'admin@placement.edu').strip().lower()
    admin_pass = getattr(settings, 'ADMIN_PASSWORD', 'admin123') or 'admin123'
    now = datetime.datetime.now(datetime.timezone.utc)
    hashed = hash_password(admin_pass)

    admins = admins_col()
    users = users_col()

    if not admins.find_one({'email': admin_email}):
        admins.insert_one({
            'email': admin_email,
            'username': 'Placement Super Admin',
            'password': hashed,
            'role': 'admin',
            'dob': datetime.datetime(1990, 1, 1, tzinfo=datetime.timezone.utc),
            'designation': 'Head Placement Officer',
            'department': 'Training & Placement Cell',
            'phone_number': '+91-9876543210',
            'permissions': ['manage_drives', 'manage_students', 'manage_eligibility', 'system_admin'],
            'last_login': now,
            'createdAt': now,
            'updatedAt': now,
        })

    existing_user = users.find_one({'email': admin_email})
    if not existing_user:
        users.insert_one({
            'email': admin_email,
            'username': 'Placement Super Admin',
            'password': hashed,
            'role': 'admin',
            'dob': datetime.datetime(1990, 1, 1, tzinfo=datetime.timezone.utc),
            'phone_number': '+91-9876543210',
            'createdAt': now,
            'updatedAt': now,
        })
    elif existing_user.get('role') != 'admin':
        users.update_one({'_id': existing_user['_id']}, {'$set': {'role': 'admin', 'updatedAt': now}})
