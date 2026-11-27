import datetime
from django.db import models


class AnalyzerUser(models.Model):
    ROLE_CHOICES = [
        ('user', 'User'),
        ('admin', 'Admin'),
    ]

    email = models.EmailField(unique=True, db_index=True)
    username = models.CharField(max_length=150)
    dob = models.DateField(default=datetime.date(1990, 1, 1))
    phone_number = models.CharField(max_length=50)
    password = models.CharField(max_length=255)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='user')
    reset_otp = models.CharField(max_length=255, blank=True, null=True)
    otp_expiry = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if self.email:
            self.email = self.email.strip().lower()
        if self.username:
            self.username = self.username.strip()
        if self.phone_number:
            self.phone_number = self.phone_number.strip()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.username} <{self.email}> [{self.role}]"


class Analysis(models.Model):
    user = models.ForeignKey(
        AnalyzerUser,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='analyses',
    )
    resume_text = models.TextField()
    job_description = models.TextField()
    score = models.FloatField()
    missing_skills = models.JSONField(default=list)
    feedback = models.JSONField(default=dict)
    skills_breakdown = models.JSONField(default=list)
    cv_explanations = models.JSONField(default=list)
    ai_model = models.CharField(max_length=50, default='gemini')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        owner = self.user.email if self.user else 'guest'
        return f"Analysis #{self.id} ({owner}) - {self.score}%"
