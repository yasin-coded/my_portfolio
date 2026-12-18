from django.db import models
from django.core.exceptions import ValidationError
from core.models import TimeStampedModel


class Profile(TimeStampedModel):
    """
    Singleton profile model representing the portfolio owner.
    SPEC B-2: exactly one row, enforced via singleton_id (unique) and clean().
    """
    singleton_id = models.PositiveSmallIntegerField(default=1, unique=True, editable=False)
    full_name = models.CharField(max_length=150)
    headline = models.CharField(max_length=255)
    bio = models.TextField()
    email = models.EmailField()
    phone = models.CharField(max_length=50)
    location = models.CharField(max_length=150)
    avatar = models.ImageField(upload_to='profiles/avatars/', blank=True, null=True)
    resume = models.FileField(upload_to='profiles/resumes/', blank=True, null=True)
    github_url = models.URLField(blank=True)
    linkedin_url = models.URLField(blank=True)
    x_url = models.URLField(blank=True)
    facebook_url = models.URLField(blank=True)
    website_url = models.URLField(blank=True)
    leetcode_url = models.URLField(blank=True)
    codechef_url = models.URLField(blank=True)
    years_of_experience = models.PositiveIntegerField(default=0)
    is_available_for_hire = models.BooleanField(default=False)
    hero_pitch = models.CharField(max_length=255, blank=True)
    typed_roles = models.JSONField(default=list, blank=True, help_text="List of strings for typing effect in hero")
    logo_text = models.CharField(max_length=50, default="", blank=True)

    def clean(self):
        super().clean()
        others = Profile.objects.all()
        if self.pk is not None:
            others = others.exclude(pk=self.pk)
        if others.exists():
            raise ValidationError(
                "A Profile instance already exists. Only one singleton profile is permitted."
            )

    def save(self, *args, **kwargs):
        # Singleton only — full field rules run in ProfileSerializer on write.
        # full_clean() here blocked resume/avatar-only PATCH on an incomplete profile row.
        self.clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Profile ({self.full_name})"

    class Meta:
        verbose_name = "Profile"
        verbose_name_plural = "Profile"
