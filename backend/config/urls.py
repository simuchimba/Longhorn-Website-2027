from django.urls import include, path
from django.views.generic import RedirectView

from cms.views import media

urlpatterns = [
    path("", RedirectView.as_view(pattern_name="dashboard:home")),
    path("admin/", include("dashboard.urls")),
    path("api/", include("cms.urls")),
    path("media/<path:name>", media, name="media"),
]
handler403 = "dashboard.views.denied"
handler404 = "dashboard.views.missing"
