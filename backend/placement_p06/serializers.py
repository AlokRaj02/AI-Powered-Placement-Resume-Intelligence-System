from rest_framework import serializers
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


class StudentSkillProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentSkillProfile
        fields = '__all__'


class PlacementDriveSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlacementDrive
        fields = '__all__'


class EligibilityResultSerializer(serializers.ModelSerializer):
    drive_details = PlacementDriveSerializer(source='drive', read_only=True)

    class Meta:
        model = EligibilityResult
        fields = '__all__'


class ReadinessAnalysisSerializer(serializers.ModelSerializer):
    drive_details = PlacementDriveSerializer(source='drive', read_only=True)

    class Meta:
        model = ReadinessAnalysis
        fields = '__all__'


class PreparationPlanSerializer(serializers.ModelSerializer):
    drive_details = PlacementDriveSerializer(source='drive', read_only=True)

    class Meta:
        model = PreparationPlan
        fields = '__all__'


class DriveApplicationSerializer(serializers.ModelSerializer):
    drive_details = PlacementDriveSerializer(source='drive', read_only=True)

    class Meta:
        model = DriveApplication
        fields = '__all__'


class RecruiterAccessLogSerializer(serializers.ModelSerializer):
    drive_company = serializers.CharField(source='drive.company_name', read_only=True, default=None)

    class Meta:
        model = RecruiterAccessLog
        fields = '__all__'


class PlacementAdminAccountSerializer(serializers.ModelSerializer):
    _id = serializers.SerializerMethodField()

    class Meta:
        model = PlacementAdminAccount
        fields = [
            'id',
            '_id',
            'username',
            'email',
            'role',
            'designation',
            'department',
            'phone_number',
            'permissions',
            'last_login',
            'created_at',
        ]

    def get__id(self, obj):
        return str(obj.id)
