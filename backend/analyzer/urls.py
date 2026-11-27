from django.urls import re_path
from . import views

urlpatterns = [
    re_path(r'^$', views.health_check, name='health_check'),
    re_path(r'^api/auth/register/?$', views.register_user, name='auth_register'),
    re_path(r'^api/auth/login/?$', views.login_user, name='auth_login'),
    re_path(r'^api/auth/forgot-password/?$', views.forgot_password, name='auth_forgot_password'),
    re_path(r'^api/auth/reset-password/?$', views.reset_password, name='auth_reset_password'),
    re_path(r'^api/analyze/?$', views.analyze_resume, name='analyze_resume'),
    re_path(r'^api/optimize/suggest/?$', views.optimize_suggest, name='optimize_suggest'),
    re_path(r'^api/history/?$', views.history_list, name='history_list'),
    re_path(r'^api/chat/?$', views.chat, name='chat'),
]
