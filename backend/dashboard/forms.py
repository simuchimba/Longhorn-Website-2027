from django import forms
from django.contrib.auth.forms import SetPasswordForm
from django.core.exceptions import ValidationError

from cms import models
from cms.blocks import ICONS, clean_html, clean_link


class ImageWidget(forms.HiddenInput):
    template_name = "dashboard/widgets/image.html"
    is_hidden = False

    def get_context(self, name, value, attrs):
        context = super().get_context(name, value, attrs)
        context["media"] = models.Media.objects.filter(pk=value).first() if value else None
        return context


class IconWidget(forms.Widget):
    template_name = "dashboard/widgets/icon.html"

    def get_context(self, name, value, attrs):
        return {**super().get_context(name, value, attrs), "icons": ICONS, "value": value}


class RichWidget(forms.Textarea):
    template_name = "dashboard/widgets/rich.html"


class LinkField(forms.CharField):
    def clean(self, value):
        value = super().clean(value)
        link = clean_link(value)
        if value and not link:
            raise ValidationError("Use a page such as /about, or a full web address.")
        return link


class StyledForm(forms.ModelForm):
    """Adds the dashboard's pickers. `wide` fields take the main column, the rest go beside it."""

    side = ()

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        for name, field in self.fields.items():
            if isinstance(field, forms.ModelChoiceField) and field.queryset.model is models.Media:
                if field.queryset.query.where and "image" in str(self._limit(name)):
                    field.widget = ImageWidget()
                else:
                    field.empty_label = "No file"
            elif name == "icon":
                field.widget = IconWidget()
            elif name.endswith("link"):
                self.fields[name] = LinkField(
                    label=field.label, required=field.required, help_text=field.help_text, max_length=300
                )
            elif isinstance(field.widget, forms.Textarea) and not isinstance(field.widget, RichWidget):
                field.widget.attrs.setdefault("rows", 4)
            if isinstance(field.widget, forms.CheckboxInput):
                field.widget.attrs["class"] = "switch"

    def _limit(self, name):
        return self._meta.model._meta.get_field(name).get_limit_choices_to()

    def main_fields(self):
        return [f for f in self if f.name not in self.side]

    def side_fields(self):
        return [f for f in self if f.name in self.side]


class TeamForm(StyledForm):
    side = ("photo", "published")

    class Meta:
        model = models.TeamMember
        fields = ["name", "designation", "group", "bio", "photo", "published"]
        widgets = {"bio": forms.Textarea(attrs={"rows": 10}),
                   "group": forms.TextInput(attrs={"list": "suggestions"})}  # fmt: skip


class ServiceForm(StyledForm):
    side = ("image", "icon", "published", "show_funds", "slug")

    class Meta:
        model = models.Service
        fields = ["title", "subtitle", "heading", "description", "points", "image", "icon",
                  "show_funds", "published", "slug"]  # fmt: skip
        widgets = {"description": forms.Textarea(attrs={"rows": 9}),
                   "points": forms.Textarea(attrs={"rows": 7})}  # fmt: skip


class FundForm(StyledForm):
    side = ("icon", "fact_sheet", "published", "slug")

    class Meta:
        model = models.Fund
        fields = ["name", "summary", "description", "minimum_amount", "minimum_period", "risk_profile",
                  "management_fee", "initial_fee", "withdrawal_fee", "early_withdrawal_fee", "valuation",
                  "income", "icon", "fact_sheet", "published", "slug"]  # fmt: skip


class ArticleForm(StyledForm):
    side = ("cover", "published", "publish_at", "category", "author", "slug")

    class Meta:
        model = models.Article
        fields = ["title", "excerpt", "body", "cover", "published", "publish_at", "category", "author",
                  "slug"]  # fmt: skip
        widgets = {
            "body": RichWidget(),
            "excerpt": forms.Textarea(attrs={"rows": 2}),
            "publish_at": forms.DateTimeInput(attrs={"type": "datetime-local"}, format="%Y-%m-%dT%H:%M"),
            "category": forms.TextInput(attrs={"list": "suggestions"}),
        }

    def clean_body(self):
        return clean_html(self.cleaned_data["body"])


class JobForm(StyledForm):
    side = ("published", "closing_date", "department", "location", "kind", "pay", "slug")

    class Meta:
        model = models.Job
        fields = ["title", "summary", "description", "published", "closing_date", "department",
                  "location", "kind", "pay", "slug"]  # fmt: skip
        widgets = {
            "description": RichWidget(),
            "summary": forms.Textarea(attrs={"rows": 2}),
            "closing_date": forms.DateInput(attrs={"type": "date"}, format="%Y-%m-%d"),
            "department": forms.TextInput(attrs={"list": "suggestions"}),
        }

    def clean_description(self):
        return clean_html(self.cleaned_data["description"])


class ApplicationForm(forms.ModelForm):
    class Meta:
        model = models.Application
        fields = ["stage", "rating", "interview_at", "notes"]
        widgets = {
            "notes": forms.Textarea(attrs={"rows": 6}),
            "rating": forms.Select(choices=[("", "Not rated"), *((n, f"{n} out of 5") for n in range(1, 6))]),
            "interview_at": forms.DateTimeInput(attrs={"type": "datetime-local"}, format="%Y-%m-%dT%H:%M"),
        }


class FaqForm(StyledForm):
    side = ("group", "published")

    class Meta:
        model = models.Faq
        fields = ["question", "answer", "group", "published"]
        widgets = {"answer": forms.Textarea(attrs={"rows": 7})}


class FaqGroupForm(StyledForm):
    class Meta:
        model = models.FaqGroup
        fields = ["name", "published"]


class BranchForm(StyledForm):
    side = ("published",)

    class Meta:
        model = models.Branch
        fields = ["name", "address", "phone", "email", "hours", "map_url", "published"]


class DocumentForm(StyledForm):
    side = ("media", "category", "published")

    class Meta:
        model = models.Document
        fields = ["title", "description", "media", "category", "published"]
        widgets = {"category": forms.TextInput(attrs={"list": "suggestions"})}


class MenuForm(StyledForm):
    side = ("location", "parent", "published")

    class Meta:
        model = models.MenuItem
        fields = ["label", "link", "location", "parent", "published"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        top = models.MenuItem.objects.filter(parent=None).exclude(pk=self.instance.pk)
        self.fields["parent"].queryset = top.order_by("-location", "order")
        self.fields["parent"].empty_label = "Nothing, it stands on its own"
        self.fields["parent"].label_from_instance = lambda i: f"{i.get_location_display()}: {i.label}"

    def clean(self):
        data = super().clean()
        parent = data.get("parent")
        if parent:
            data["location"] = parent.location
            if self.instance.pk and self.instance.children.exists():
                self.add_error("parent", "This menu has links of its own, so it can't go inside another.")
        return data

    def save(self, commit=True):
        item = super().save(commit)
        item.children.update(location=item.location)
        return item


class PersonForm(StyledForm):
    side = ("role", "is_active")

    class Meta:
        model = models.User
        fields = ["first_name", "last_name", "username", "email", "role", "is_active"]
        labels = {"is_active": "Can sign in"}
        help_texts = {
            "username": "Used to sign in.", "is_active": "",
            "role": "Administrators do everything. Editors change content. Client support answers enquiries. Recruiters handle jobs and applicants.",
        }  # fmt: skip

    def __init__(self, *args, user, **kwargs):
        super().__init__(*args, **kwargs)
        self.user = user

    def clean(self):
        data = super().clean()
        if self.instance.pk == self.user.pk and (
            data.get("role") != models.User.Role.ADMIN or not data.get("is_active")
        ):
            raise ValidationError("You can't remove your own administrator access. Ask another administrator.")
        return data


class ProfileForm(forms.ModelForm):
    class Meta:
        model = models.User
        fields = ["first_name", "last_name", "username", "email"]
        help_texts = {"username": "You sign in with this."}
        widgets = {
            "first_name": forms.TextInput(attrs={"autocomplete": "given-name"}),
            "last_name": forms.TextInput(attrs={"autocomplete": "family-name"}),
            "username": forms.TextInput(attrs={"autocomplete": "username", "autocapitalize": "none"}),
            "email": forms.EmailInput(attrs={"autocomplete": "email"}),
        }


class PasswordForm(SetPasswordForm):
    """Asks for the current password, except when someone replaces a temporary one."""

    current = forms.CharField(
        label="Current password", strip=False,
        widget=forms.PasswordInput(attrs={"autocomplete": "current-password"}),
    )
    field_order = ["current", "new_password1", "new_password2"]

    def __init__(self, user, *args, **kwargs):
        super().__init__(user, *args, **kwargs)
        self.fields["new_password1"].help_text = "At least 10 characters. A few unrelated words work well."
        self.fields["new_password2"].label = "New password again"
        self.fields["new_password2"].help_text = ""
        if user.must_change_password:
            del self.fields["current"]

    def clean_current(self):
        value = self.cleaned_data["current"]
        if not self.user.check_password(value):
            raise ValidationError("Your current password isn't right.")
        return value

    def clean_new_password1(self):
        value = self.cleaned_data["new_password1"]
        if self.user.check_password(value):
            raise ValidationError("Choose a password you haven't used here before.")
        return value

    def save(self, commit=True):
        self.user.must_change_password = False
        return super().save(commit)


class MediaForm(forms.ModelForm):
    class Meta:
        model = models.Media
        fields = ["title", "alt"]


class EnquiryForm(forms.ModelForm):
    class Meta:
        model = models.Enquiry
        fields = ["status", "assigned_to", "notes"]
        widgets = {"notes": forms.Textarea(attrs={"rows": 5})}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        people = models.User.objects.filter(is_active=True).filter(role__in=["admin", "support"])
        self.fields["assigned_to"].queryset = people
        self.fields["assigned_to"].empty_label = "Nobody yet"
        self.fields["assigned_to"].label_from_instance = lambda u: u.display_name


SETTINGS_TABS = {
    "general": ("General", "Contact details, header and social links", [
        "tagline", "phone", "email", "client_login_url", "header_button_label", "header_button_link",
        "whatsapp", "facebook", "linkedin", "x", "logo", "notify_email", "jobs_email"]),
    "announcement": ("Announcement", "A message across the top of every page", [
        "announcement_on", "announcement_text", "announcement_link_label", "announcement_link"]),
    "footer": ("Footer", "The closing section and risk warning on every page", [
        "footer_eyebrow", "footer_heading", "footer_button_label", "footer_button_link", "footer_about",
        "regulator_note", "risk_note"]),
    "assistant": ("Chat assistant", "How the Ask Longhorn assistant greets and helps visitors", [
        "assistant_on", "assistant_greeting", "assistant_intro", "assistant_suggestions",
        "assistant_notes"]),
}  # fmt: skip


def settings_form(tab):
    return forms.modelform_factory(models.SiteSettings, form=StyledForm, fields=SETTINGS_TABS[tab][2])
