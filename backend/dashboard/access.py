from functools import wraps

from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied
from django.shortcuts import redirect

from cms.models import Activity

RULES = {
    "any": lambda user: True,
    "edit": lambda user: user.can_edit,
    "answer": lambda user: user.can_answer,
    "hire": lambda user: user.can_hire,
    "admin": lambda user: user.is_site_admin,
}


def allow(rule):
    """Every dashboard view uses this: signed in, own password chosen, and the right role."""

    def decorate(view):
        @wraps(view)
        @login_required
        def inner(request, *args, **kwargs):
            if request.user.must_change_password:
                return redirect("dashboard:password")
            if not RULES[rule](request.user):
                raise PermissionDenied
            return view(request, *args, **kwargs)

        return inner

    return decorate


def record(request, action, subject, url=""):
    Activity.objects.create(user=request.user, action=action, subject=str(subject)[:240], url=url)
