from django.urls import include, path

urlpatterns = [
    path("access-requests/", include("apps.Auth.Access.urls")),
    path("", include("apps.Auth.Signin.urls")),
    path("", include("apps.Auth.Signup.urls")),
    path("", include("apps.Auth.Forgotpass.urls")),
    path("", include("apps.Auth.OTP.urls")),
    path("", include("apps.Auth.Security.urls")),
]
