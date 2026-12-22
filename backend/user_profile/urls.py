from django.urls import path
from user_profile.views import ProfileBootstrapView, ProfileView

urlpatterns = [
    path('bootstrap/', ProfileBootstrapView.as_view(), name='profile_bootstrap'),
    path('', ProfileView.as_view(), name='profile_detail'),
]
