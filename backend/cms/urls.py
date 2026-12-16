from django.urls import path

from . import views

urlpatterns = [
    path("site/", views.site),
    path("page/", views.page),
    path("services/<slug:slug>/", views.service),
    path("funds/<slug:slug>/", views.fund),
    path("articles/<slug:slug>/", views.article),
    path("jobs/<slug:slug>/", views.job),
    path("applications/", views.apply),
    path("knowledge/", views.knowledge),
    path("paths/", views.paths),
    path("enquiries/", views.enquiry),
    path("visits/", views.visit),
]
