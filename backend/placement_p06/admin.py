from django.contrib import admin
from .models import (
    StudentSkillProfile,
    PlacementDrive,
    EligibilityResult,
    ReadinessAnalysis,
    PreparationPlan,
    DriveApplication,
    RecruiterAccessLog,
    PlacementAdminAccount,
)


@admin.register(StudentSkillProfile)
class StudentSkillProfileAdmin(admin.ModelAdmin):
    list_display = ('student_id', 'student_name', 'department', 'cgpa', 'updated_at')
    list_filter = ('department',)
    search_fields = ('student_id', 'student_name', 'email')


@admin.register(PlacementDrive)
class PlacementDriveAdmin(admin.ModelAdmin):
    list_display = ('id', 'company_name', 'role_title', 'min_cgpa', 'package_lpa', 'approval_status', 'is_active', 'drive_date')
    list_filter = ('approval_status', 'is_active')
    search_fields = ('company_name', 'role_title')


@admin.register(EligibilityResult)
class EligibilityResultAdmin(admin.ModelAdmin):
    list_display = ('student_id', 'drive', 'is_eligible', 'status', 'manual_override', 'checked_at')
    list_filter = ('is_eligible', 'manual_override', 'status')
    search_fields = ('student_id', 'drive__company_name')


@admin.register(ReadinessAnalysis)
class ReadinessAnalysisAdmin(admin.ModelAdmin):
    list_display = ('student_id', 'drive', 'readiness_score', 'skill_match_percentage', 'analyzed_at')
    search_fields = ('student_id', 'drive__company_name')


@admin.register(PreparationPlan)
class PreparationPlanAdmin(admin.ModelAdmin):
    list_display = ('student_id', 'drive', 'created_at')
    search_fields = ('student_id', 'drive__company_name')


@admin.register(DriveApplication)
class DriveApplicationAdmin(admin.ModelAdmin):
    list_display = ('id', 'student_id', 'drive', 'status', 'applied_at', 'updated_at')
    list_filter = ('status',)
    search_fields = ('student_id', 'drive__company_name')


@admin.register(RecruiterAccessLog)
class RecruiterAccessLogAdmin(admin.ModelAdmin):
    list_display = ('recruiter_email', 'student_id', 'action', 'drive', 'timestamp')
    list_filter = ('action',)
    search_fields = ('recruiter_email', 'student_id')


@admin.register(PlacementAdminAccount)
class PlacementAdminAccountAdmin(admin.ModelAdmin):
    list_display = ('username', 'email', 'designation', 'department', 'created_at')
    search_fields = ('username', 'email')
