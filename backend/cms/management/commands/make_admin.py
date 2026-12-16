import secrets

from django.conf import settings
from django.core.management.base import BaseCommand

from cms.models import User

ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789"


class Command(BaseCommand):
    help = "Creates the first administrator, or resets their password with --reset."

    def add_arguments(self, parser):
        parser.add_argument("--username", default="admin")
        parser.add_argument("--reset", action="store_true")

    def handle(self, username, reset, **options):
        user = User.objects.filter(username=username).first()
        if user and not reset:
            self.stdout.write(f"The account '{username}' already exists. Use --reset for a new password.")
            return
        password = "-".join("".join(secrets.choice(ALPHABET) for _ in range(5)) for _ in range(3))
        user = user or User(username=username)
        user.role, user.is_active, user.must_change_password = User.Role.ADMIN, True, True
        user.set_password(password)
        user.save()
        note = settings.BASE_DIR / "ADMIN-LOGIN.txt"
        note.write_text(
            f"Longhorn website dashboard\n\nAddress:  {settings.BACKEND_URL}/admin/\nUsername: {username}\n"
            f"Password: {password}\n\nYou will choose your own password the first time you sign in.\n"
            "Delete this file afterwards.\n",
            encoding="utf-8",
        )
        self.stdout.write(self.style.SUCCESS(f"\nDashboard login\n  Username: {username}\n  Password: {password}"))
        self.stdout.write(f"  Also saved in {note}\n")
