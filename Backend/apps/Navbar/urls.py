from django.urls import include, path

urlpatterns = [
    path("", include("apps.Navbar.Profile.urls")),
    path("", include("apps.Navbar.Settings.urls")),
]
