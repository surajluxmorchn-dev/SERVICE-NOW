from django.urls import path

from apps.Auth.Signup.views import SignUpView

urlpatterns = [
    path("sign-up/", SignUpView.as_view(), name="sign-up"),
]
