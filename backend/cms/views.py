import hmac
import json
import logging
import re
from pathlib import Path

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import SuspiciousFileOperation, ValidationError
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.mail import EmailMessage
from django.core.validators import validate_email
from django.db.models import F
from django.http import FileResponse, Http404, HttpResponse, JsonResponse
from django.utils import timezone
from django.utils.text import slugify
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from . import content
from .models import Application, Article, Enquiry, Fund, Job, PageView, Service, SiteSettings
from .uploads import is_real_document

log = logging.getLogger(__name__)
NOT_FOUND = {"error": "not_found"}
INLINE = {"webp": "image/webp", "pdf": "application/pdf"}


def limited(key, most, seconds):
    """True once `key` has been used `most` times within `seconds`."""
    cache.add(key, 0, seconds)
    try:
        return cache.incr(key) > most
    except ValueError:
        return False


def from_website(request):
    key = request.headers.get("X-Site-Key", "")
    return hmac.compare_digest(key.encode(), settings.SITE_API_KEY.encode())


@require_GET
def site(request):
    return JsonResponse(content.site_dict())


@require_GET
def page(request):
    found = content.find_page(request.GET.get("path", ""), request.GET.get("preview"))
    return JsonResponse(content.page_dict(*found)) if found else JsonResponse(NOT_FOUND, status=404)


def one(queryset, build, slug):
    item = queryset.filter(slug=slug).first()
    return JsonResponse(build(item)) if item else JsonResponse(NOT_FOUND, status=404)


@require_GET
def service(request, slug):
    def build(item):
        return {**content.service_dict(item), "funds": content.funds() if item.show_funds else []}

    return one(Service.objects.filter(published=True), build, slug)


@require_GET
def fund(request, slug):
    return one(Fund.objects.filter(published=True), content.fund_dict, slug)


@require_GET
def article(request, slug):
    def build(item):
        more = [a for a in content.articles() if a["slug"] != slug][:3]
        return {**content.article_card(item), "body": item.body, "more": more}

    return one(Article.objects.live(), build, slug)


@require_GET
def job(request, slug):
    return one(Job.objects.filter(published=True), content.job_dict, slug)


@require_GET
def knowledge(request):
    return JsonResponse({"text": content.knowledge()})


@require_GET
def paths(request):
    return JsonResponse({"paths": content.public_paths()})


def read(request):
    try:
        data = json.loads(request.body)
    except ValueError:
        return {}
    return data if isinstance(data, dict) else {}


@csrf_exempt  # Called by the website's server with a shared key, not by a browser with cookies.
@require_POST
def enquiry(request):
    if not from_website(request):
        return JsonResponse({"error": "forbidden"}, status=403)
    data = read(request)
    if data.get("website"):  # A hidden field that only bots fill in.
        return JsonResponse({"ok": True})
    visitor = str(data.get("visitor", ""))[:64] or "unknown"
    if limited(f"enquiry:{visitor}", 5, 3600):
        return JsonResponse({"error": "busy"}, status=429)

    sizes = {"name": 120, "email": 254, "phone": 40, "topic": 120, "message": 3000, "page": 200}
    values = {k: str(data.get(k) or "").strip()[:size] for k, size in sizes.items()}
    errors = {}
    if len(values["name"]) < 2:
        errors["name"] = "Enter your name."
    if len(values["message"]) < 5:
        errors["message"] = "Tell us how we can help."
    if not values["email"] and not values["phone"]:
        errors["email"] = "Enter an email address or a phone number so we can reply."
    if values["email"]:
        try:
            validate_email(values["email"])
        except ValidationError:
            errors["email"] = "Enter a full email address, such as name@example.com."
    if errors:
        return JsonResponse({"errors": errors}, status=400)

    item = Enquiry.objects.create(**values)
    notify(item)
    return JsonResponse({"ok": True}, status=201)


def notify(item):
    send_email(
        SiteSettings.load().notify_email,
        "New website enquiry",
        f"{item.name} ({item.email or item.phone})\n{item.topic}\n\n{item.message}\n\n"
        f"Reply from the dashboard: {settings.BACKEND_URL}/admin/enquiries/{item.pk}/",
        reply_to=[item.email] if item.email else None,
    )


def send_email(to, subject, body, **extra):
    if not (to and settings.EMAIL_HOST):
        return
    try:
        EmailMessage(subject=subject, body=body, to=[to], **extra).send()
    except Exception:  # The message is already saved, so a mail problem must not lose it.
        log.exception("Could not send an email")


MAX_CV = 5 * 1024 * 1024


@csrf_exempt  # Called by the website's server with a shared key, not by a browser with cookies.
@require_POST
def apply(request):
    if not from_website(request):
        return JsonResponse({"error": "forbidden"}, status=403)
    data = request.POST
    if data.get("website"):  # A hidden field that only bots fill in.
        return JsonResponse({"ok": True})
    visitor = data.get("visitor", "")[:64] or "unknown"
    if limited(f"apply:{visitor}", 12, 3600):
        return JsonResponse({"error": "busy"}, status=429)
    role = Job.objects.open().filter(slug=data.get("job", "")).first()
    if not role:
        return JsonResponse({"error": "closed"}, status=410)

    sizes = {"name": 120, "email": 254, "phone": 40, "town": 80, "current_role": 120, "letter": 5000}
    values = {k: data.get(k, "").strip()[:size] for k, size in sizes.items()}
    errors = {}
    if len(values["name"]) < 2:
        errors["name"] = "Enter your full name."
    try:
        validate_email(values["email"])
    except ValidationError:
        errors["email"] = "Enter a full email address, such as name@example.com."
    if len(re.sub(r"\D", "", values["phone"])) < 7:
        errors["phone"] = "Enter a phone number we can reach you on."
    if data.get("consent") != "yes":
        errors["consent"] = "Tick the box so we can consider your application."
    cv = request.FILES.get("cv")
    suffix = Path(cv.name).suffix.lower() if cv else ""
    if not cv:
        errors["cv"] = "Attach your CV."
    elif suffix not in {".pdf", ".docx"}:
        errors["cv"] = "Save your CV as a PDF or Word (.docx) file, then attach it."
    elif cv.size > MAX_CV:
        errors["cv"] = "Your CV must be smaller than 5 MB."
    elif not is_real_document(content_of := cv.read(), suffix):
        errors["cv"] = "This file can't be opened. Save it again as a PDF, then attach it."
    if errors:
        return JsonResponse({"errors": errors}, status=400)

    item = Application(job=role, consent_at=timezone.now(), **values)
    item.cv.save(f"{slugify(values['name'])[:50] or 'applicant'}-cv{suffix}", ContentFile(content_of), save=False)
    item.save()
    send_email(
        SiteSettings.load().jobs_email,
        f"New application: {role.title}",
        f"{item.name} has applied for {role.title}.\n\n"
        f"Open it in the dashboard: {settings.BACKEND_URL}/admin/applications/{item.pk}/",
    )
    return JsonResponse({"ok": True}, status=201)


@csrf_exempt
@require_POST
def visit(request):
    if not from_website(request):
        return JsonResponse({"error": "forbidden"}, status=403)
    path = str(read(request).get("path", ""))[:200]
    known = cache.get("public-paths")
    if known is None:
        known = set(content.public_paths())
        cache.set("public-paths", known, 60)
    if path in known:
        row, _ = PageView.objects.get_or_create(date=timezone.localdate(), path=path)
        PageView.objects.filter(pk=row.pk).update(count=F("count") + 1)
    return HttpResponse(status=204)


@require_GET
def media(request, name):
    """Serves uploads. Only pictures and PDFs may open in the browser; the rest download."""
    try:
        if not default_storage.exists(name):
            raise Http404
        file = default_storage.open(name)
    except (SuspiciousFileOperation, OSError) as error:
        raise Http404 from error
    kind = INLINE.get(name.rsplit(".", 1)[-1])
    response = FileResponse(
        file, content_type=kind or "application/octet-stream", as_attachment=not kind
    )
    response["Cache-Control"] = "public, max-age=31536000, immutable"
    response["Cross-Origin-Resource-Policy"] = "cross-origin"
    return response
