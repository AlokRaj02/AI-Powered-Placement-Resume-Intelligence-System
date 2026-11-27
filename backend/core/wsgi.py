"""
WSGI config for unified AI Resume Analyzer Django backend.
"""

import os
import sys
from pathlib import Path

from django.core.wsgi import get_wsgi_application

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')

application = get_wsgi_application()
app = application

# On Vercel serverless without Postgres, initialize ephemeral /tmp/db.sqlite3 once per cold start
if os.getenv('VERCEL') and os.getenv('USE_POSTGRES', 'false').lower() not in ('true', '1', 'yes'):
    _tmp_db = Path('/tmp/db.sqlite3')
    if not _tmp_db.exists():
        try:
            from django.core.management import call_command
            call_command('migrate', interactive=False, verbosity=0)
        except Exception:
            pass
