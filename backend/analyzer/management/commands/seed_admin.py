from django.conf import settings
from django.core.management.base import BaseCommand

from analyzer.mongo import seed_admin_in_mongo


class Command(BaseCommand):
    help = 'Seed default Placement Super Admin into MongoDB Atlas admins and users collections'

    def handle(self, *args, **options):
        admin_email = (getattr(settings, 'ADMIN_EMAIL', 'admin@placement.edu') or 'admin@placement.edu').strip().lower()
        seed_admin_in_mongo()
        self.stdout.write(self.style.SUCCESS(f"MongoDB Atlas admin seeded/verified for: {admin_email}"))
