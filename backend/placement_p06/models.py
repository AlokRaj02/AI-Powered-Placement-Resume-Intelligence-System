from django.db import models


class StudentSkillProfile(models.Model):
    student_id = models.CharField(max_length=100, unique=True, db_index=True)
    student_name = models.CharField(max_length=200, default="Student")
    email = models.EmailField(blank=True, null=True)
    department = models.CharField(max_length=100, default="Computer Science")
    cgpa = models.FloatField(default=0.0)
    skills = models.JSONField(default=dict, help_text="e.g. {'Java': 85, 'SQL': 80}")
    projects = models.JSONField(default=list, help_text="List of project evidence objects")
    assessments = models.JSONField(default=list, help_text="List of assessment score objects")
    certifications = models.JSONField(default=list, help_text="List of certification strings")
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.student_name} ({self.student_id})"


class PlacementDrive(models.Model):
    APPROVAL_CHOICES = [
        ('APPROVED', 'Approved'),
        ('PENDING', 'Pending'),
        ('REJECTED', 'Rejected'),
    ]

    company_name = models.CharField(max_length=200)
    role_title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    eligibility_departments = models.JSONField(default=list, help_text="e.g. ['Computer Science', 'Information Technology']")
    min_cgpa = models.FloatField(default=6.0)
    package_lpa = models.FloatField(default=12.0)
    mandatory_skills = models.JSONField(default=list, help_text="List of mandatory skill strings")
    preferred_skills = models.JSONField(default=list, help_text="List of preferred skill strings")
    drive_date = models.DateField(null=True, blank=True)
    application_deadline = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    approval_status = models.CharField(max_length=20, choices=APPROVAL_CHOICES, default='APPROVED')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.company_name} - {self.role_title}"


class EligibilityResult(models.Model):
    student_id = models.CharField(max_length=100, db_index=True)
    drive = models.ForeignKey(PlacementDrive, on_delete=models.CASCADE, related_name='eligibility_results')
    is_eligible = models.BooleanField(default=False)
    status = models.CharField(max_length=50, default="INELIGIBLE")
    gap_reasons = models.JSONField(default=list)
    manual_override = models.BooleanField(default=False)
    override_status = models.CharField(max_length=20, blank=True, default="")
    override_remarks = models.TextField(blank=True, default="")
    override_by = models.CharField(max_length=200, blank=True, default="")
    checked_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('student_id', 'drive')

    def __str__(self):
        return f"{self.student_id} - {self.drive.company_name}: {'ELIGIBLE' if self.is_eligible else 'INELIGIBLE'}"


class ReadinessAnalysis(models.Model):
    student_id = models.CharField(max_length=100, db_index=True)
    drive = models.ForeignKey(PlacementDrive, on_delete=models.CASCADE, related_name='readiness_analyses')
    readiness_score = models.FloatField(default=0.0)
    skill_match_percentage = models.FloatField(default=0.0)
    evidence_score = models.FloatField(default=0.0)
    matched_skills = models.JSONField(default=list)
    missing_mandatory_skills = models.JSONField(default=list)
    missing_preferred_skills = models.JSONField(default=list)
    analyzed_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('student_id', 'drive')

    def __str__(self):
        return f"{self.student_id} - {self.drive.company_name} Readiness: {self.readiness_score}%"


class PreparationPlan(models.Model):
    student_id = models.CharField(max_length=100, db_index=True)
    drive = models.ForeignKey(PlacementDrive, on_delete=models.CASCADE, related_name='preparation_plans')
    recommended_steps = models.JSONField(default=list)
    recommended_projects = models.JSONField(default=list)
    learning_resources = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('student_id', 'drive')

    def __str__(self):
        return f"Prep Plan for {self.student_id} - {self.drive.company_name}"


class DriveApplication(models.Model):
    STATUS_CHOICES = [
        ('APPLIED', 'Applied'),
        ('SHORTLISTED', 'Shortlisted'),
        ('ONLINE_TEST', 'Online Test'),
        ('INTERVIEW', 'Interview'),
        ('SELECTED', 'Selected'),
        ('REJECTED', 'Rejected'),
    ]

    student_id = models.CharField(max_length=100, db_index=True)
    drive = models.ForeignKey(PlacementDrive, on_delete=models.CASCADE, related_name='applications')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='APPLIED')
    notes = models.TextField(blank=True, default="")
    applied_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('student_id', 'drive')

    def __str__(self):
        return f"{self.student_id} -> {self.drive.company_name} [{self.status}]"


class RecruiterAccessLog(models.Model):
    recruiter_id = models.CharField(max_length=100)
    recruiter_email = models.CharField(max_length=200)
    student_id = models.CharField(max_length=100, db_index=True)
    action = models.CharField(max_length=100, default="VIEW_READINESS")
    drive = models.ForeignKey(PlacementDrive, on_delete=models.SET_NULL, null=True, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.recruiter_email} viewed {self.student_id} at {self.timestamp}"


class PlacementAdminAccount(models.Model):
    username = models.CharField(max_length=150)
    email = models.EmailField(unique=True)
    password_hash = models.CharField(max_length=255)
    role = models.CharField(max_length=30, default='admin')
    designation = models.CharField(max_length=150, default='Placement Coordinator')
    department = models.CharField(max_length=150, default='Training & Placement Cell')
    phone_number = models.CharField(max_length=50, default='+91-9876543210')
    permissions = models.JSONField(
        default=list,
        blank=True,
        help_text="e.g. ['manage_drives', 'manage_students', 'manage_eligibility']",
    )
    reset_otp = models.CharField(max_length=255, blank=True, null=True)
    otp_expiry = models.DateTimeField(blank=True, null=True)
    last_login = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.username} ({self.email})"
