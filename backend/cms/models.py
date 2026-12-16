from pathlib import Path

from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.core.files.storage import FileSystemStorage
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone
from django.utils.text import slugify


class User(AbstractUser):
    class Role(models.TextChoices):
        ADMIN = "admin", "Administrator"
        EDITOR = "editor", "Editor"
        SUPPORT = "support", "Client support"
        RECRUITER = "recruiter", "Recruiter"

    role = models.CharField(max_length=10, choices=Role, default=Role.EDITOR)
    must_change_password = models.BooleanField(default=False)

    @property
    def display_name(self):
        return self.get_full_name() or self.username

    @property
    def is_site_admin(self):
        return self.role == self.Role.ADMIN

    @property
    def can_edit(self):
        return self.role in {self.Role.ADMIN, self.Role.EDITOR}

    @property
    def can_answer(self):
        return self.role in {self.Role.ADMIN, self.Role.SUPPORT}

    @property
    def can_hire(self):
        return self.role in {self.Role.ADMIN, self.Role.RECRUITER}


class Media(models.Model):
    """A picture or document. Seeded pictures keep an outside address until they are copied in."""

    IMAGE, DOCUMENT = "image", "document"
    kind = models.CharField(max_length=10, choices=[(IMAGE, "Image"), (DOCUMENT, "Document")])
    title = models.CharField(max_length=200)
    alt = models.CharField("Description for screen readers", max_length=300, blank=True)
    file = models.FileField(upload_to="library/%Y/%m/", blank=True)
    external_url = models.URLField(max_length=500, blank=True)
    width = models.PositiveIntegerField(null=True, blank=True)
    height = models.PositiveIntegerField(null=True, blank=True)
    size = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.title

    @property
    def url(self):
        return f"{settings.BACKEND_URL}{self.file.url}" if self.file else self.external_url

    @property
    def path(self):
        """Address to use inside the dashboard, whatever host it is opened on."""
        return self.file.url if self.file else self.external_url

    def as_dict(self):
        return {"url": self.url, "alt": self.alt, "width": self.width, "height": self.height}

    def usage(self):
        """Names of everything showing this file, so it is never deleted from under a page."""
        names = []
        fields = self._meta.get_fields(include_hidden=True)
        for field in (x for x in fields if x.auto_created and not x.concrete):
            names += [str(o) for o in field.related_model.objects.filter(**{field.field.name: self})]
        if self.kind == self.IMAGE:
            names += [p.name for p in Page.objects.all() if p.uses_image(self.pk)]
        return names


def image_field(label="Picture", **kwargs):
    return models.ForeignKey(
        Media,
        verbose_name=label,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        limit_choices_to={"kind": Media.IMAGE},
        **kwargs,
    )


class SiteSettings(models.Model):
    tagline = models.CharField("Top bar text", max_length=120, blank=True)
    logo = image_field("Logo", help_text="Leave empty to use the standard Longhorn logo.")
    phone = models.CharField("Main phone", max_length=40)
    email = models.EmailField("Main email")
    client_login_url = models.URLField("Client login address")
    header_button_label = models.CharField("Header button", max_length=40, blank=True)
    header_button_link = models.CharField("Header button link", max_length=300, blank=True)

    announcement_on = models.BooleanField("Show the announcement bar", default=False)
    announcement_text = models.CharField("Announcement", max_length=200, blank=True)
    announcement_link_label = models.CharField("Link text", max_length=40, blank=True)
    announcement_link = models.CharField("Link", max_length=300, blank=True)

    footer_eyebrow = models.CharField("Small text above the heading", max_length=80, blank=True)
    footer_heading = models.TextField("Footer heading", max_length=200, blank=True)
    footer_button_label = models.CharField("Footer button", max_length=40, blank=True)
    footer_button_link = models.CharField("Footer button link", max_length=300, blank=True)
    footer_about = models.TextField("Text under the logo", max_length=300, blank=True)
    regulator_note = models.CharField("Regulator note", max_length=120, blank=True)
    risk_note = models.TextField("Risk warning", max_length=600, blank=True)
    facebook = models.URLField("Facebook", blank=True)
    linkedin = models.URLField("LinkedIn", blank=True)
    x = models.URLField("X", blank=True)
    whatsapp = models.CharField(
        "WhatsApp number", max_length=20, blank=True, help_text="With country code, e.g. 260950000000"
    )

    assistant_on = models.BooleanField("Show the chat assistant", default=True)
    assistant_greeting = models.CharField("Greeting", max_length=120, blank=True)
    assistant_intro = models.CharField("Line under the greeting", max_length=200, blank=True)
    assistant_suggestions = models.TextField(
        "Suggested questions", blank=True, help_text="One per line, up to four."
    )
    assistant_notes = models.TextField(
        "Extra facts for the assistant",
        max_length=6000,
        blank=True,
        help_text="It already knows the funds, services, team, branches and FAQs on this site.",
    )
    notify_email = models.EmailField(
        "Send new enquiries to", blank=True, help_text="Needs email set up in backend/.env."
    )
    jobs_email = models.EmailField(
        "Tell this address about new job applications", blank=True,
        help_text="Needs email set up in backend/.env. The message never includes the CV.",
    )

    class Meta:
        verbose_name = verbose_name_plural = "site settings"

    def __str__(self):
        return "Site settings"

    @classmethod
    def load(cls):
        return cls.objects.select_related("logo").get_or_create(
            pk=1,
            defaults={
                "phone": "+260 211 25 25 40",
                "email": "info@longhorn-associates.com",
                "client_login_url": "https://longsmart.longhorn-associates.com/web/login",
            },
        )[0]


class Ordered(models.Model):
    order = models.PositiveIntegerField(default=0, editable=False)
    published = models.BooleanField("Show on the website", default=True)

    class Meta:
        abstract = True
        ordering = ["order", "id"]

    def save(self, *args, **kwargs):
        if self._state.adding and not self.order:
            last = type(self).objects.aggregate(m=models.Max("order"))["m"] or 0
            self.order = last + 1
        super().save(*args, **kwargs)


class Slugged(models.Model):
    slug = models.SlugField(
        "Web address", max_length=120, unique=True, blank=True, help_text="Leave empty to create it."
    )
    slug_source = "title"

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(getattr(self, self.slug_source))[:100] or "item"
            slug, n = base, 2
            while type(self).objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug, n = f"{base}-{n}", n + 1
            self.slug = slug
        super().save(*args, **kwargs)


class MenuItem(Ordered):
    class Location(models.TextChoices):
        HEADER = "header", "Main menu"
        FOOTER = "footer", "Footer"

    location = models.CharField("Where", max_length=10, choices=Location)
    parent = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.CASCADE, related_name="children",
        verbose_name="Inside", help_text="Choose a menu to place this link under it.",
    )
    label = models.CharField("Text", max_length=60)
    link = models.CharField(
        max_length=300, blank=True, help_text="A page such as /about, or a full web address."
    )

    def __str__(self):
        return self.label


def lines(text):
    return [line.strip() for line in text.splitlines() if line.strip()]


class Page(models.Model):
    """`content` is live. `draft` holds unpublished changes in the same shape."""

    name = models.CharField("Page name", max_length=100)
    path = models.CharField("Web address", max_length=200, unique=True)
    is_system = models.BooleanField(default=False, editable=False)
    content = models.JSONField(null=True, editable=False)
    draft = models.JSONField(null=True, editable=False)
    published_at = models.DateTimeField(null=True, editable=False)
    updated_at = models.DateTimeField(default=timezone.now, editable=False)
    updated_by = models.ForeignKey(User, null=True, editable=False, on_delete=models.SET_NULL)

    class Meta:
        ordering = ["path"]

    def __str__(self):
        return self.name

    @property
    def status(self):
        if self.content is None:
            return "draft"
        return "changed" if self.draft is not None else "live"

    @property
    def working(self):
        return self.draft if self.draft is not None else (self.content or {})

    def uses_image(self, pk):
        from .blocks import image_ids

        return pk in image_ids(self.content) | image_ids(self.draft)


class PageVersion(models.Model):
    page = models.ForeignKey(Page, on_delete=models.CASCADE, related_name="versions")
    content = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL)

    class Meta:
        ordering = ["-created_at", "-id"]


class TeamMember(Ordered):
    name = models.CharField(max_length=120)
    designation = models.CharField("Job title", max_length=160)
    group = models.CharField(max_length=80, help_text="People are shown together by group.")
    photo = image_field("Photo")
    bio = models.TextField("Biography", blank=True)

    def __str__(self):
        return self.name


class Service(Ordered, Slugged):
    title = models.CharField(max_length=120)
    subtitle = models.CharField("Short line", max_length=160)
    heading = models.CharField(max_length=160, default="Your ambitions, expertly supported.")
    description = models.TextField(help_text="Leave an empty line between paragraphs.")
    points = models.TextField("Key points", blank=True, help_text="One per line.")
    icon = models.CharField(max_length=30, default="shield-check")
    image = image_field()
    show_funds = models.BooleanField("List the Unit Trust funds on this page", default=False)

    def __str__(self):
        return self.title


class Fund(Ordered, Slugged):
    slug_source = "name"
    name = models.CharField(max_length=120)
    icon = models.CharField(max_length=30, default="landmark")
    summary = models.CharField("Short description", max_length=240)
    description = models.TextField(
        "Full description", blank=True, help_text="Leave an empty line between paragraphs."
    )
    minimum_amount = models.DecimalField(
        "Minimum investment (K)", max_digits=14, decimal_places=2, null=True, blank=True
    )
    minimum_period = models.CharField("Minimum period", max_length=60, blank=True)
    risk_profile = models.CharField(
        max_length=20, blank=True,
        choices=[(r, r) for r in ("Low Risk", "Moderate Risk", "High Risk")],
    )
    management_fee = models.DecimalField(
        "Annual management fee (%)", max_digits=5, decimal_places=2, null=True, blank=True
    )
    initial_fee = models.DecimalField(
        "Initial fee (%)", max_digits=5, decimal_places=2, null=True, blank=True
    )
    withdrawal_fee = models.DecimalField(
        "Withdrawal fee (%)", max_digits=5, decimal_places=2, null=True, blank=True
    )
    early_withdrawal_fee = models.DecimalField(
        "Early withdrawal fee (%)", max_digits=5, decimal_places=2, null=True, blank=True
    )
    valuation = models.CharField(max_length=40, blank=True)
    income = models.CharField("Income distribution", max_length=60, blank=True)
    fact_sheet = models.ForeignKey(
        Media, null=True, blank=True, on_delete=models.PROTECT, related_name="+",
        limit_choices_to={"kind": Media.DOCUMENT}, help_text="Upload a PDF in Media first.",
    )

    def __str__(self):
        return self.name


class FaqGroup(Ordered):
    name = models.CharField(max_length=100)

    def __str__(self):
        return self.name


class Faq(Ordered):
    group = models.ForeignKey(FaqGroup, on_delete=models.PROTECT, related_name="faqs")
    question = models.CharField(max_length=240)
    answer = models.TextField()

    class Meta(Ordered.Meta):
        verbose_name = "question"

    def __str__(self):
        return self.question


class Branch(Ordered):
    name = models.CharField(max_length=120)
    address = models.TextField()
    phone = models.CharField(max_length=40)
    email = models.EmailField(blank=True)
    hours = models.CharField("Opening hours", max_length=160, blank=True)
    map_url = models.URLField("Map link", max_length=500, blank=True)

    class Meta(Ordered.Meta):
        verbose_name_plural = "branches"

    def __str__(self):
        return self.name


class ArticleQuerySet(models.QuerySet):
    def live(self):
        return self.filter(published=True, publish_at__lte=timezone.now())


class Article(Slugged):
    title = models.CharField(max_length=180)
    category = models.CharField(max_length=60, default="News")
    excerpt = models.CharField("Summary", max_length=300)
    cover = image_field("Cover picture")
    body = models.TextField()
    author = models.CharField(max_length=100, blank=True)
    published = models.BooleanField("Publish", default=False)
    publish_at = models.DateTimeField(
        "Publish date", default=timezone.now, help_text="Choose a future time to schedule it."
    )
    objects = ArticleQuerySet.as_manager()

    class Meta:
        ordering = ["-publish_at", "-id"]

    def __str__(self):
        return self.title


class Document(Ordered):
    title = models.CharField(max_length=160)
    category = models.CharField(max_length=80, default="General")
    description = models.CharField(max_length=240, blank=True)
    media = models.ForeignKey(
        Media, verbose_name="File", on_delete=models.PROTECT, related_name="+",
        limit_choices_to={"kind": Media.DOCUMENT}, help_text="Upload the file in Media first.",
    )

    def __str__(self):
        return self.title


class JobQuerySet(models.QuerySet):
    def open(self):
        today = timezone.localdate()
        return self.filter(published=True).filter(
            models.Q(closing_date=None) | models.Q(closing_date__gte=today)
        )


class Job(Ordered, Slugged):
    class Kind(models.TextChoices):
        FULL_TIME = "FULL_TIME", "Full time"
        PART_TIME = "PART_TIME", "Part time"
        CONTRACT = "CONTRACTOR", "Contract"
        TEMPORARY = "TEMPORARY", "Temporary"
        INTERN = "INTERN", "Internship"

    title = models.CharField("Job title", max_length=140)
    summary = models.CharField("Short description", max_length=300)
    description = models.TextField(
        "Full description", help_text="Cover the role, responsibilities and what you are looking for."
    )
    department = models.CharField(max_length=80)
    location = models.CharField(max_length=80, default="Lusaka")
    kind = models.CharField("Type", max_length=12, choices=Kind, default=Kind.FULL_TIME)
    pay = models.CharField(max_length=100, blank=True, help_text="Shown to applicants if filled in.")
    closing_date = models.DateField(
        null=True, blank=True, help_text="Applications stop at the end of this day."
    )
    posted_at = models.DateField(default=timezone.localdate, editable=False)
    objects = JobQuerySet.as_manager()

    class Meta(Ordered.Meta):
        verbose_name = "job opening"

    def __str__(self):
        return self.title

    @property
    def is_open(self):
        return self.published and (not self.closing_date or self.closing_date >= timezone.localdate())


def private_files():
    """CVs are kept apart from the media library, so no public address ever leads to them."""
    return FileSystemStorage(location=settings.PRIVATE_ROOT, base_url=None)


class Application(models.Model):
    class Stage(models.TextChoices):
        NEW = "new", "New"
        REVIEW = "review", "Reviewing"
        SHORTLIST = "shortlist", "Shortlisted"
        INTERVIEW = "interview", "Interview"
        HIRED = "hired", "Hired"
        DECLINED = "declined", "Not selected"

    job = models.ForeignKey(Job, on_delete=models.PROTECT, related_name="applications")
    name = models.CharField(max_length=120)
    email = models.EmailField()
    phone = models.CharField(max_length=40)
    town = models.CharField(max_length=80, blank=True)
    current_role = models.CharField(max_length=120, blank=True)
    letter = models.TextField(max_length=5000, blank=True)
    cv = models.FileField(upload_to="cv/%Y/", storage=private_files, max_length=200)
    stage = models.CharField(max_length=10, choices=Stage, default=Stage.NEW)
    rating = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    interview_at = models.DateTimeField("Interview", null=True, blank=True)
    notes = models.TextField("Private notes", blank=True)
    consent_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.name}, {self.job}"

    @property
    def cv_type(self):
        return Path(self.cv.name).suffix.lstrip(".").upper()

    def delete(self, *args, **kwargs):
        """Deleting an application also deletes the CV from the server."""
        name, storage = self.cv.name, self.cv.storage
        result = super().delete(*args, **kwargs)
        if name:
            storage.delete(name)
        return result


class Enquiry(models.Model):
    class Status(models.TextChoices):
        NEW = "new", "New"
        OPEN = "open", "In progress"
        DONE = "done", "Done"

    name = models.CharField(max_length=120)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    topic = models.CharField(max_length=120, blank=True)
    message = models.TextField(max_length=3000)
    page = models.CharField(max_length=200, blank=True)
    status = models.CharField(max_length=10, choices=Status, default=Status.NEW)
    assigned_to = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL)
    notes = models.TextField("Internal notes", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name_plural = "enquiries"

    def __str__(self):
        return f"Enquiry from {self.name}"


class PageView(models.Model):
    """One counter per page per day. Nothing about the visitor is stored."""

    date = models.DateField()
    path = models.CharField(max_length=200)
    count = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["date", "path"], name="one_row_per_day")]


class Activity(models.Model):
    user = models.ForeignKey(User, null=True, on_delete=models.SET_NULL)
    action = models.CharField(max_length=40)
    subject = models.CharField(max_length=240)
    url = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
