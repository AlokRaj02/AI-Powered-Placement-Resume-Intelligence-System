from django.contrib import admin
from .models import Analysis, AnalyzerUser


@admin.register(AnalyzerUser)
class AnalyzerUserAdmin(admin.ModelAdmin):
    list_display = ('id', 'username', 'email', 'role', 'phone_number', 'created_at')
    list_filter = ('role',)
    search_fields = ('username', 'email')


@admin.register(Analysis)
class AnalysisAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'score', 'ai_model', 'created_at')
    list_filter = ('ai_model',)
    search_fields = ('user__email', 'resume_text', 'job_description')
