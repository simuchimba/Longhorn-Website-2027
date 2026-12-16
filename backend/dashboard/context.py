from django.conf import settings
from django.urls import reverse

from cms.models import Application, Enquiry

from .access import RULES

NAV = [
    ("", [("Overview", "layout-dashboard", "home", [], "any"),
          ("Enquiries", "inbox", "enquiries", [], "answer")]),
    ("Website", [("Pages", "panels-top-left", "pages", [], "edit"),
                 ("Menus", "menu", "list", ["menus"], "edit"),
                 ("Media", "images", "media", [], "edit")]),
    ("Content", [("Team", "users", "list", ["team"], "edit"),
                 ("Funds", "landmark", "list", ["funds"], "edit"),
                 ("Services", "briefcase", "list", ["services"], "edit"),
                 ("Insights", "newspaper", "list", ["articles"], "edit"),
                 ("Questions", "message-circle-question", "list", ["faqs"], "edit"),
                 ("Branches", "map-pin", "list", ["branches"], "edit"),
                 ("Documents", "file-text", "list", ["documents"], "edit")]),
    ("Recruitment", [("Job openings", "briefcase-business", "list", ["jobs"], "hire"),
                     ("Applications", "clipboard-list", "applications", [], "hire")]),
    ("Account", [("Settings", "settings-2", "profile", [], "any"),
                 ("People", "key-round", "list", ["people"], "admin"),
                 ("Activity", "history", "activity", [], "admin")]),
]  # fmt: skip


def dashboard(request):
    user = getattr(request, "user", None)
    if not user or not user.is_authenticated:
        return {"site_url": settings.FRONTEND_URL}
    new = {}
    if user.can_answer:
        new["Enquiries"] = Enquiry.objects.filter(status="new").count()
    if user.can_hire:
        new["Applications"] = Application.objects.filter(stage="new").count()
    groups = []
    for name, items in NAV:
        shown = []
        for label, icon, view, args, rule in items:
            if not RULES[rule](user):
                continue
            url = reverse(f"dashboard:{view}", args=args)
            root = reverse("dashboard:settings", args=["x"])[:-2] if view == "profile" else url
            active = request.path == url if view == "home" else request.path.startswith(root)
            shown.append({"label": label, "icon": icon, "url": url, "active": active, "new": new.get(label)})
        if shown:
            groups.append((name, shown))
    return {
        "nav": groups,
        "site_url": settings.FRONTEND_URL,
    }
