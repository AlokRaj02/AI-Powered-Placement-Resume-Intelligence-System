from django.urls import re_path
from . import views

urlpatterns = [
    re_path(r'^profile/(?P<student_id>[^/]+)/sync-resume/?$', views.sync_resume_to_profile, name='sync_resume_to_profile'),
    re_path(r'^profile/(?P<student_id>[^/]+)/?$', views.profile_detail, name='profile_detail'),
    re_path(r'^drives/?$', views.placement_drives, name='placement_drives'),
    re_path(r'^drives/search/?$', views.placement_drives, name='placement_drives_search'),
    re_path(r'^evaluate/(?P<student_id>[^/]+)/(?P<drive_id>\d+)/?$', views.evaluate_drive_readiness, name='evaluate_drive_readiness'),
    re_path(r'^overview/(?P<student_id>[^/]+)/?$', views.student_overview, name='student_overview'),
    re_path(r'^applications/apply/?$', views.apply_to_drive, name='apply_to_drive'),
    re_path(r'^applications/(?P<student_id>[^/]+)/?$', views.student_applications, name='student_applications'),
    re_path(r'^what-if/(?P<student_id>[^/]+)/?$', views.what_if_simulator, name='what_if_simulator'),
    re_path(r'^recruiter/students/?$', views.recruiter_student_list, name='recruiter_student_list'),
    re_path(r'^analytics/drive/(?P<drive_id>\d+)/?$', views.drive_analytics, name='drive_analytics'),
    re_path(r'^analytics/batch/?$', views.batch_analytics, name='batch_analytics'),
    re_path(r'^seed/?$', views.seed_demo_data, name='seed_demo_data'),

    # Admin Exclusive Endpoints
    re_path(r'^admin/login/?$', views.admin_login, name='admin_login'),
    re_path(r'^admin/drives/?$', views.admin_drives, name='admin_drives'),
    re_path(r'^admin/drives/(?P<drive_id>\d+)/status/?$', views.admin_drive_status, name='admin_drive_status'),
    re_path(r'^admin/drives/(?P<drive_id>\d+)/export/?$', views.admin_export_drive_csv, name='admin_export_drive_csv'),
    re_path(r'^admin/drives/(?P<drive_id>\d+)/?$', views.admin_drive_detail, name='admin_drive_detail'),
    re_path(r'^admin/students/(?P<student_id>[^/]+)/eligibility/?$', views.admin_override_eligibility, name='admin_override_eligibility'),
    re_path(r'^admin/students/?$', views.admin_students, name='admin_students'),
    re_path(r'^admin/applications/(?P<app_id>\d+)/?$', views.admin_update_application, name='admin_update_application'),
    re_path(r'^admin/applications/?$', views.admin_applications, name='admin_applications'),
    re_path(r'^admin/audit-logs/?$', views.admin_audit_logs, name='admin_audit_logs'),
    re_path(r'^admin/admins-list/?$', views.admin_admins_list, name='admin_admins_list'),
    re_path(r'^admin/create-admin/?$', views.admin_create_admin, name='admin_create_admin'),
]
