import base64
import datetime
import io
import json
import re
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
import zlib

import jwt
from django.conf import settings
from django.core.mail import send_mail

from .mongo import admins_col, to_object_id, users_col


def _extract_docx_text(file_bytes: bytes) -> str:
    try:
        import docx  # type: ignore

        doc = docx.Document(io.BytesIO(file_bytes))
        parts = [p.text for p in doc.paragraphs if p.text]
        for table in doc.tables:
            for row in table.rows:
                row_text = ' '.join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    parts.append(row_text)
        extracted = '\n'.join(parts).strip()
        if extracted:
            return extracted
    except Exception:
        pass

    try:
        with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
            if 'word/document.xml' not in zf.namelist():
                return ''
            xml_bytes = zf.read('word/document.xml')
        root = ET.fromstring(xml_bytes)
        ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
        paragraphs = []
        for p in root.findall('.//w:p', ns):
            texts = [t.text for t in p.findall('.//w:t', ns) if t.text]
            if texts:
                paragraphs.append(''.join(texts))
        return '\n'.join(paragraphs).strip()
    except Exception:
        return ''


def _decode_pdf_literal_string(raw: bytes) -> str:
    out = bytearray()
    i = 0
    n = len(raw)
    while i < n:
        ch = raw[i]
        if ch == 0x5C and i + 1 < n:
            nxt = raw[i + 1]
            if nxt == 0x6E:
                out.append(0x0A)
                i += 2
            elif nxt == 0x72:
                out.append(0x0D)
                i += 2
            elif nxt == 0x74:
                out.append(0x09)
                i += 2
            elif nxt == 0x62:
                out.append(0x08)
                i += 2
            elif nxt == 0x66:
                out.append(0x0C)
                i += 2
            elif nxt in (0x28, 0x29, 0x5C):
                out.append(nxt)
                i += 2
            elif 0x30 <= nxt <= 0x37:
                oct_digits = bytes([nxt])
                j = i + 2
                while j < min(n, i + 4) and 0x30 <= raw[j] <= 0x37:
                    oct_digits += bytes([raw[j]])
                    j += 1
                out.append(int(oct_digits, 8) & 0xFF)
                i = j
            else:
                out.append(nxt)
                i += 2
        else:
            out.append(ch)
            i += 1

    data = bytes(out)
    if data.startswith(b'\xfe\xff'):
        return data[2:].decode('utf-16-be', errors='ignore')
    return data.decode('latin-1', errors='ignore')


def _extract_pdf_text_fallback(file_bytes: bytes) -> str:
    chunks = []
    for match in re.finditer(rb'stream\r?\n(.*?)\r?\n?endstream', file_bytes, re.DOTALL):
        stream_data = match.group(1)
        decompressed = None
        for wbits in (zlib.MAX_WBITS, -zlib.MAX_WBITS):
            try:
                decompressed = zlib.decompress(stream_data)
                break
            except Exception:
                continue
        text_stream = decompressed if decompressed is not None else stream_data

        for lit_match in re.finditer(rb'\(((?:\\.|[^\\()])*)\)\s*Tj', text_stream):
            s = _decode_pdf_literal_string(lit_match.group(1))
            if s.strip():
                chunks.append(s)

        for arr_match in re.finditer(rb'\[(.*?)\]\s*TJ', text_stream, re.DOTALL):
            parts = []
            for lit in re.finditer(rb'\(((?:\\.|[^\\()])*)\)', arr_match.group(1)):
                parts.append(_decode_pdf_literal_string(lit.group(1)))
            joined = ''.join(parts)
            if joined.strip():
                chunks.append(joined)

    return '\n'.join(chunks).strip()


def _extract_pdf_text(file_bytes: bytes) -> str:
    try:
        from pypdf import PdfReader  # type: ignore

        reader = PdfReader(io.BytesIO(file_bytes))
        pages = [page.extract_text() or '' for page in reader.pages]
        text = '\n'.join(p for p in pages if p.strip()).strip()
        if text:
            return text
    except Exception:
        pass

    return _extract_pdf_text_fallback(file_bytes)


def extract_resume_text(uploaded_file) -> tuple[str, bytes | None, str]:
    raw_bytes = uploaded_file.read()
    filename = (getattr(uploaded_file, 'name', '') or '').lower()
    content_type = (getattr(uploaded_file, 'content_type', '') or '').lower()

    if content_type == 'application/pdf' or filename.endswith('.pdf'):
        text = _extract_pdf_text(raw_bytes)
        return text, raw_bytes, 'application/pdf'

    if filename.endswith('.docx') or 'wordprocessingml' in content_type or 'msword' in content_type:
        text = _extract_docx_text(raw_bytes)
        return text, None, content_type or 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

    return raw_bytes.decode('utf-8', errors='replace').strip(), None, content_type or 'text/plain'


def _normalize_gemini_contents(contents):
    normalized = []
    for item in contents:
        if isinstance(item, dict) and 'parts' in item:
            normalized.append({
                'role': item.get('role', 'user'),
                'parts': item['parts'],
            })
        elif isinstance(item, dict) and 'text' in item:
            normalized.append({
                'role': 'user',
                'parts': [{'text': item['text']}],
            })
        elif isinstance(item, dict) and 'inline_data' in item:
            normalized.append({
                'role': 'user',
                'parts': [{'inlineData': item['inline_data']}],
            })
        elif isinstance(item, str):
            normalized.append({
                'role': 'user',
                'parts': [{'text': item}],
            })
    return normalized


def call_gemini(contents, response_mime_type: str | None = None) -> str:
    api_key = getattr(settings, 'GEMINI_API_KEY', '') or ''
    if not api_key:
        raise RuntimeError('GEMINI_API_KEY is not configured in environment variables.')

    model_name = getattr(settings, 'GEMINI_MODEL', 'gemini-2.5-flash') or 'gemini-2.5-flash'
    normalized_contents = _normalize_gemini_contents(contents)

    payload: dict = {'contents': normalized_contents}
    if response_mime_type:
        payload['generationConfig'] = {'responseMimeType': response_mime_type}

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode('utf-8'),
        headers={'Content-Type': 'application/json'},
        method='POST',
    )

    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            resp_data = json.loads(resp.read().decode('utf-8'))
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode('utf-8', errors='replace')
        raise RuntimeError(f"Gemini API HTTP {exc.code}: {err_body}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Gemini API connection error: {exc.reason}") from exc

    candidates = resp_data.get('candidates') or []
    if not candidates:
        raise RuntimeError(f"Gemini API returned no candidates: {resp_data}")

    parts = candidates[0].get('content', {}).get('parts', [])
    text_parts = [p.get('text', '') for p in parts if 'text' in p]
    return ''.join(text_parts).strip()


def extract_json_from_text(ai_text: str) -> dict:
    start_idx = ai_text.find('{')
    end_idx = ai_text.rfind('}')
    if start_idx != -1 and end_idx != -1 and end_idx >= start_idx:
        return json.loads(ai_text[start_idx:end_idx + 1])
    return json.loads(ai_text)


def extract_text_from_pdf_via_gemini(pdf_bytes: bytes) -> str:
    b64_pdf = base64.b64encode(pdf_bytes).decode('ascii')
    contents = [
        {
            'role': 'user',
            'parts': [
                {'text': 'Extract all readable resume text verbatim from this PDF document. Return plain text only.'},
                {'inlineData': {'mimeType': 'application/pdf', 'data': b64_pdf}},
            ],
        }
    ]
    return call_gemini(contents)


def create_jwt_token(user_id, role: str, email: str, name: str, expires_days: int = 30) -> str:
    payload = {
        'id': str(user_id),
        'role': role,
        'email': email,
        'name': name,
        'exp': datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=expires_days),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm='HS256')


def decode_bearer_token(request) -> tuple[dict | None, str | None]:
    """
    Extract and decode the Bearer JWT from the Authorization header.
    Returns (decoded_payload, error_kind) where error_kind is None, 'missing', or 'invalid'.
    """
    auth_header = request.headers.get('Authorization', '')
    if not auth_header.startswith('Bearer '):
        return None, 'missing'

    token = auth_header.split(' ', 1)[1].strip()
    if not token or token in ('null', 'undefined'):
        return None, 'missing'

    try:
        return jwt.decode(token, settings.JWT_SECRET, algorithms=['HS256']), None
    except jwt.InvalidTokenError:
        return None, 'invalid'


def get_request_user(request) -> tuple[dict | None, dict | None]:
    """
    Decode Bearer JWT and look up user in MongoDB 'users' (or 'admins') collection.
    """
    decoded, err = decode_bearer_token(request)
    if err or not decoded:
        return None, None

    user_doc = None
    oid = to_object_id(decoded.get('id'))
    email = (decoded.get('email') or '').strip().lower()

    if oid is not None:
        user_doc = users_col().find_one({'_id': oid}, {'password': 0})
        if not user_doc:
            user_doc = admins_col().find_one({'_id': oid}, {'password': 0})
    elif email:
        user_doc = users_col().find_one({'email': email}, {'password': 0})
        if not user_doc:
            user_doc = admins_col().find_one({'email': email}, {'password': 0})

    return user_doc, decoded


def has_configured_smtp() -> bool:
    user = (getattr(settings, 'EMAIL_HOST_USER', '') or '').strip()
    password = (getattr(settings, 'EMAIL_HOST_PASSWORD', '') or '').strip()
    placeholder_users = {'', 'your_email@gmail.com', 'your-email@gmail.com'}
    placeholder_passes = {'', 'your_app_password', 'your-16-character-google-app-password'}
    return user not in placeholder_users and password not in placeholder_passes


def send_otp_email(to_email: str, otp: str, is_admin: bool = False) -> bool:
    if not has_configured_smtp():
        print(f"[AUTH] Reset OTP for {to_email}: {otp}")
        return False

    subject = 'RESUME AI: Administrator Password Reset OTP' if is_admin else 'RESUME AI: Password Reset OTP'
    message = (
        f"SECURITY OVERRIDE INITIATED.\n\n"
        f"Your Authorization OTP is: {otp}\n\n"
        f"This OTP expires in 10 minutes."
    )
    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[to_email],
            fail_silently=False,
        )
        return True
    except Exception as exc:
        print(f"[AUTH] SMTP delivery failed for {to_email}: {exc}. Falling back to demo OTP.")
        print(f"[AUTH] Reset OTP for {to_email}: {otp}")
        return False
