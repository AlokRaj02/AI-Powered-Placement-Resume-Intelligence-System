"""
Root URL configuration for the unified AI Resume Analyzer Django backend.
"""

from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/p06/', include('placement_p06.urls')),
    path('', include('analyzer.urls')),
]
