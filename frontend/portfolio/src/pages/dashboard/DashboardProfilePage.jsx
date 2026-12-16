import { useState, useEffect, useRef } from 'react';
import { useForm, Controller } from 'react-hook-form';
import * as z from 'zod';
import {
  User,
  LockKeyhole,
  Save,
  Plus,
  X,
  FileText,
  UploadCloud,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import {
  useProfile,
  useUpdateProfile,
  useChangePassword,
} from '../../hooks/useDashboardData';
import { Card, CardContent } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input, { Textarea } from '../../components/ui/Input';
import ImageUploader from '../../components/dashboard/ImageUploader';
import Skeleton from '../../components/ui/Skeleton';
import { handleServerFormErrors } from '../../utils/formErrors';
import { toast } from 'sonner';
import { cn } from '../../utils/cn';
import { appendProfileAvatarFields } from '../../utils/dashboardMediaFormData';

function resumeFileNameFromUrl(url) {
  if (!url) return 'resume.pdf';
  try {
    const path = new URL(url, window.location.origin).pathname;
    const base = path.split('/').pop();
    return base ? decodeURIComponent(base) : 'resume.pdf';
  } catch {
    const base = String(url).split('/').pop();
    return base ? decodeURIComponent(base) : 'resume.pdf';
  }
}

const profileSchema = z.object({
  full_name: z.string().min(1, 'Full name is required').max(150),
  headline: z.string().min(1, 'Headline is required').max(255),
  bio: z.string().min(1, 'Bio is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(1, 'Phone is required').max(50),
  location: z.string().min(1, 'Location is required').max(150),
  logo_text: z.string().max(50),
  hero_pitch: z.string().max(255).optional(),
  years_of_experience: z.coerce.number().min(0).default(0),
  is_available_for_hire: z.boolean().default(true),
  github_url: z.string().url('Must be a valid URL').or(z.literal('')).optional(),
  linkedin_url: z.string().url('Must be a valid URL').or(z.literal('')).optional(),
  x_url: z.string().url('Must be a valid URL').or(z.literal('')).optional(),
  facebook_url: z.string().url('Must be a valid URL').or(z.literal('')).optional(),
  leetcode_url: z.string().url('Must be a valid URL').or(z.literal('')).optional(),
  codechef_url: z.string().url('Must be a valid URL').or(z.literal('')).optional(),
});

const passwordSchema = z
  .object({
    old_password: z.string().min(1, 'Current password is required'),
    new_password: z.string().min(8, 'New password must be at least 8 characters long'),
    confirm_password: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'New passwords do not match.',
    path: ['confirm_password'],
  });

export function DashboardProfilePage() {
  const { data: profile, isLoading } = useProfile();
  const updateProfileMutation = useUpdateProfile();
  const changePasswordMutation = useChangePassword();

  // Avatar and resume files
  const [avatarFile, setAvatarFile] = useState(null);
  const [initialAvatarUrl, setInitialAvatarUrl] = useState(null);
  const [pendingClearAvatar, setPendingClearAvatar] = useState(false);

  const [initialResumeUrl, setInitialResumeUrl] = useState(null);
  const [resumeError, setResumeError] = useState(null);
  const [resumeDeleting, setResumeDeleting] = useState(false);
  const [resumeUploading, setResumeUploading] = useState(false);
  const resumeInputRef = useRef(null);

  // Dynamic typed_roles list
  const [typedRoles, setTypedRoles] = useState([]);
  const [newRoleInput, setNewRoleInput] = useState('');

  // Profile Form
  const {
    register: registerProfile,
    handleSubmit: handleSubmitProfile,
    reset: resetProfile,
    setError: setProfileError,
    control: profileControl,
    formState: { errors: profileErrors },
  } = useForm({
    defaultValues: {
      full_name: '',
      headline: '',
      bio: '',
      email: '',
      phone: '',
      location: '',
      logo_text: '',
      hero_pitch: '',
      years_of_experience: 0,
      is_available_for_hire: true,
      github_url: '',
      linkedin_url: '',
      x_url: '',
      facebook_url: '',
      leetcode_url: '',
      codechef_url: '',
    },
  });

  // Password Form
  const {
    register: registerPassword,
    handleSubmit: handleSubmitPassword,
    reset: resetPassword,
    setError: setPasswordError,
    formState: { errors: passwordErrors },
  } = useForm({
    defaultValues: {
      old_password: '',
      new_password: '',
      confirm_password: '',
    },
  });

  // Pre-fill profile form when data loads
  useEffect(() => {
    if (profile) {
      resetProfile({
        full_name: profile.full_name || '',
        headline: profile.headline || '',
        bio: profile.bio || '',
        email: profile.email || '',
        phone: profile.phone || '',
        location: profile.location || '',
        logo_text: profile.logo_text || '',
        hero_pitch: profile.hero_pitch || '',
        years_of_experience: profile.years_of_experience ?? 0,
        is_available_for_hire: Boolean(profile.is_available_for_hire),
        github_url: profile.github_url || '',
        linkedin_url: profile.linkedin_url || '',
        x_url: profile.x_url || '',
        facebook_url: profile.facebook_url || '',
        leetcode_url: profile.leetcode_url || '',
        codechef_url: profile.codechef_url || '',
      });

      setInitialAvatarUrl(profile.avatar || null);
      setAvatarFile(null);
      setPendingClearAvatar(false);

      if (profile.resume) setInitialResumeUrl(profile.resume);
      else setInitialResumeUrl(null);

      if (Array.isArray(profile.typed_roles)) {
        setTypedRoles(profile.typed_roles);
      }
    }
  }, [profile, resetProfile]);

  // Typed roles handlers
  const handleAddRole = (e) => {
    e?.preventDefault();
    const trimmed = newRoleInput.trim();
    if (trimmed && !typedRoles.includes(trimmed)) {
      setTypedRoles([...typedRoles, trimmed]);
      setNewRoleInput('');
    }
  };

  const handleRemoveRole = (roleToRemove) => {
    setTypedRoles(typedRoles.filter((r) => r !== roleToRemove));
  };

  const openResumePicker = () => {
    if (resumeUploading || resumeDeleting) return;
    setResumeError(null);
    resumeInputRef.current?.click();
  };

  const syncResumeFromProfile = (data) => {
    setInitialResumeUrl(data?.resume || null);
    setResumeError(null);
    if (resumeInputRef.current) resumeInputRef.current.value = '';
  };

  const uploadResumeFile = async (file) => {
    setResumeUploading(true);
    setResumeError(null);
    try {
      const formData = new FormData();
      formData.append('resume', file);
      const updated = await updateProfileMutation.mutateAsync(formData);
      syncResumeFromProfile(updated);
      toast.success('Resume saved.');
    } catch (err) {
      const msg = handleServerFormErrors(err, null, 'Could not upload resume.');
      setResumeError(msg);
    } finally {
      setResumeUploading(false);
    }
  };

  // Resume upload (.pdf, max 5 MB per SPEC B-21) — saves immediately on pick
  const handleResumeChange = async (e) => {
    setResumeError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setResumeError('Resume must be a PDF (.pdf).');
      e.target.value = '';
      return;
    }

    if (file.size < 1024) {
      setResumeError('That file looks empty. Choose a real PDF.');
      e.target.value = '';
      return;
    }

    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      setResumeError(`File is too large (max 5 MB).`);
      e.target.value = '';
      return;
    }

    await uploadResumeFile(file);
    e.target.value = '';
  };

  const resumeBusy = resumeUploading || resumeDeleting;

  const handleDeleteResume = async () => {
    if (!initialResumeUrl) return;
    const confirmed = window.confirm('Remove this resume? The download button on the home page will be hidden.');
    if (!confirmed) return;

    setResumeDeleting(true);
    setResumeError(null);
    try {
      const formData = new FormData();
      formData.append('clear_resume', 'true');
      const updated = await updateProfileMutation.mutateAsync(formData);
      syncResumeFromProfile(updated);
      toast.success('Resume removed.');
    } catch (err) {
      handleServerFormErrors(err, null, 'Could not remove resume.');
    } finally {
      setResumeDeleting(false);
    }
  };

  // Profile submission
  const onSubmitProfile = async (values) => {
    const parsed = profileSchema.safeParse(values);
    if (!parsed.success) {
      const messages = [];
      parsed.error.issues.forEach((issue) => {
        const field = issue.path[0];
        setProfileError(field, { type: 'manual', message: issue.message });
        if (field) {
          messages.push(`${field}: ${issue.message}`);
        } else {
          messages.push(issue.message);
        }
      });
      toast.error(
        messages.length > 0
          ? messages.slice(0, 3).join(' | ') +
              (messages.length > 3 ? ` (+${messages.length - 3} more)` : '')
          : 'Please fix the highlighted profile fields.'
      );
      return;
    }

    const formData = new FormData();
    const saveValues = parsed.data;
    Object.entries(saveValues).forEach(([key, val]) => {
      if (key === 'is_available_for_hire') return;
      if (val !== undefined && val !== null) {
        formData.append(key, typeof val === 'boolean' ? String(val) : val);
      }
    });
    formData.append('is_available_for_hire', saveValues.is_available_for_hire ? 'true' : 'false');

    // Append JSON list of typed roles
    formData.append('typed_roles', JSON.stringify(typedRoles));

    appendProfileAvatarFields(formData, { avatarFile, pendingClearAvatar });

    try {
      const updated = await updateProfileMutation.mutateAsync(formData);
      syncResumeFromProfile(updated);
      setInitialAvatarUrl(updated?.avatar || null);
      setAvatarFile(null);
      setPendingClearAvatar(false);
      toast.success('Profile details updated successfully.');
    } catch (err) {
      handleServerFormErrors(err, setProfileError, 'Failed to update profile.');
    }
  };

  // Change password submission
  const onSubmitPassword = async (values) => {
    const parsed = passwordSchema.safeParse(values);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) => {
        const field = issue.path[0];
        setPasswordError(field, { type: 'manual', message: issue.message });
      });
      return;
    }

    try {
      await changePasswordMutation.mutateAsync({
        old_password: values.old_password,
        new_password: values.new_password,
      });
      toast.success('Password changed successfully.');
      resetPassword();
    } catch (err) {
      handleServerFormErrors(err, setPasswordError, 'Failed to change password.');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-5xl">
        <Skeleton className="h-8 w-48" />
        <Card className="border-border/80 bg-surface/90">
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div>
        <h1 className="font-mono text-xl font-bold text-text">$ edit_profile</h1>
        <p className="font-mono text-xs text-text-muted mt-1">
          // Master biography, personal branding, resume, social accounts, and credential security
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Profile Form */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-border/80 bg-surface/90">
            <CardContent className="p-5 md:p-6 space-y-5">
              <div className="flex items-center gap-2 text-accent font-mono text-sm border-b border-border/80 pb-3">
                <User className="w-4 h-4" />
                <span className="font-bold">Profile Identity & Branding</span>
              </div>

              <form onSubmit={handleSubmitProfile(onSubmitProfile)} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Full Name"
                    required
                    placeholder="e.g., Jane Doe"
                    error={profileErrors.full_name?.message}
                    {...registerProfile('full_name')}
                  />
                  <Input
                    label="Navbar Logo Text"
                    required
                    placeholder="e.g., yasin or jdoe"
                    helperText="Controls logo branding in navbar and footer"
                    error={profileErrors.logo_text?.message}
                    {...registerProfile('logo_text')}
                  />
                </div>

                <Input
                  label="Headline"
                  required
                  placeholder="e.g., Full Stack Engineer & Cloud Systems Architect"
                  error={profileErrors.headline?.message}
                  {...registerProfile('headline')}
                />

                <Input
                  label="Hero 1-2 Line Pitch"
                  placeholder="e.g., I build high-concurrency microservices and resilient user interfaces."
                  error={profileErrors.hero_pitch?.message}
                  {...registerProfile('hero_pitch')}
                />

                {/* Typed Roles Dynamic List */}
                <div className="space-y-2">
                  <label className="font-mono text-xs font-medium text-text-muted block">
                    Hero Typing Roles (Animated in Hero)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newRoleInput}
                      onChange={(e) => setNewRoleInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddRole();
                        }
                      }}
                      placeholder="e.g., Cloud Architect"
                      className="flex-1 bg-surface-2 border border-border rounded-md px-3.5 py-1.5 font-mono text-xs text-text outline-none focus:border-accent"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleAddRole}
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                    >
                      Add
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {typedRoles.map((role) => (
                      <span
                        key={role}
                        className="inline-flex items-center gap-1.5 font-mono text-xs px-2.5 py-1 rounded bg-surface-2 border border-border text-text"
                      >
                        {role}
                        <button
                          type="button"
                          onClick={() => handleRemoveRole(role)}
                          className="text-text-muted hover:text-danger cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <Textarea
                  label="Full Biography (Bio)"
                  rows={4}
                  required
                  placeholder="3-5 paragraphs describing your journey, technical philosophy, and experience..."
                  error={profileErrors.bio?.message}
                  {...registerProfile('bio')}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Email Address"
                    type="email"
                    required
                    error={profileErrors.email?.message}
                    {...registerProfile('email')}
                  />
                  <Input
                    label="Phone"
                    required
                    error={profileErrors.phone?.message}
                    {...registerProfile('phone')}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Location"
                    required
                    placeholder="e.g., Dhaka, Bangladesh"
                    error={profileErrors.location?.message}
                    {...registerProfile('location')}
                  />
                  <Input
                    label="Years of Experience"
                    type="number"
                    min={0}
                    error={profileErrors.years_of_experience?.message}
                    {...registerProfile('years_of_experience')}
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Controller
                    name="is_available_for_hire"
                    control={profileControl}
                    render={({ field: { value, onChange, ref, name } }) => (
                      <input
                        type="checkbox"
                        id="hire_available"
                        ref={ref}
                        name={name}
                        checked={Boolean(value)}
                        onChange={(e) => onChange(e.target.checked)}
                        className="rounded border-border bg-surface-2 text-accent focus:ring-accent"
                      />
                    )}
                  />
                  <label htmlFor="hire_available" className="font-mono text-xs text-text select-none cursor-pointer">
                    Available for hire / taking new clients
                  </label>
                </div>

                {/* Social Links */}
                <div className="pt-3 border-t border-border/80 space-y-3">
                  <p className="font-mono text-xs font-semibold text-text">Social Profiles & Links</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="GitHub URL"
                      placeholder="https://github.com/..."
                      error={profileErrors.github_url?.message}
                      {...registerProfile('github_url')}
                    />
                    <Input
                      label="LinkedIn URL"
                      placeholder="https://linkedin.com/in/..."
                      error={profileErrors.linkedin_url?.message}
                      {...registerProfile('linkedin_url')}
                    />
                    <Input
                      label="X (Twitter) URL"
                      placeholder="https://x.com/..."
                      error={profileErrors.x_url?.message}
                      {...registerProfile('x_url')}
                    />
                    <Input
                      label="Facebook URL"
                      placeholder="https://facebook.com/..."
                      error={profileErrors.facebook_url?.message}
                      {...registerProfile('facebook_url')}
                    />
                    <Input
                      label="LeetCode URL"
                      placeholder="https://leetcode.com/u/..."
                      error={profileErrors.leetcode_url?.message}
                      {...registerProfile('leetcode_url')}
                    />
                    <Input
                      label="CodeChef URL"
                      placeholder="https://www.codechef.com/users/..."
                      error={profileErrors.codechef_url?.message}
                      {...registerProfile('codechef_url')}
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={updateProfileMutation.isPending}
                  disabled={updateProfileMutation.isPending}
                  leftIcon={<Save className="w-4 h-4" />}
                  className="w-full sm:w-auto font-mono text-xs"
                >
                  Save Profile Details
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar Column: Avatar, Resume & Password Security */}
        <div className="space-y-6">
          {/* Avatar Upload Card */}
          <Card className="border-border/80 bg-surface/90">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-accent font-mono text-xs font-semibold uppercase">
                <User className="w-3.5 h-3.5" />
                <span>Profile Avatar</span>
              </div>
              <ImageUploader
                label="Portrait Avatar"
                value={avatarFile || initialAvatarUrl}
                previewClassName="aspect-square max-w-[220px] mx-auto rounded-full overflow-hidden"
                helperText="JPG, PNG or WebP under 2 MB"
                onChange={(file) => {
                  if (file instanceof File) {
                    setAvatarFile(file);
                    setPendingClearAvatar(false);
                    return;
                  }
                  if (file === null && initialAvatarUrl) {
                    setAvatarFile(null);
                    setPendingClearAvatar(true);
                  }
                }}
              />
              {pendingClearAvatar && initialAvatarUrl ? (
                <p className="font-mono text-xs text-warning">
                  Avatar will be removed when you save profile details.
                </p>
              ) : null}
            </CardContent>
          </Card>

          {/* Resume Upload Card */}
          <Card className="border-border/80 bg-surface/90">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-accent font-mono text-xs font-semibold uppercase">
                <FileText className="w-3.5 h-3.5" />
                <span>Resume Document</span>
              </div>

              <input
                ref={resumeInputRef}
                type="file"
                accept=".pdf"
                onChange={handleResumeChange}
                className="sr-only"
                tabIndex={-1}
                aria-hidden
              />

              {initialResumeUrl ? (
                <div className="rounded-lg border border-border/70 bg-surface-2/50 p-3 space-y-3">
                  <div className="flex items-start gap-2 font-mono text-xs text-text">
                    <FileText className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] uppercase tracking-wide text-text-muted">Your resume</p>
                      <p className="font-semibold truncate" title={resumeFileNameFromUrl(initialResumeUrl)}>
                        {resumeFileNameFromUrl(initialResumeUrl)}
                      </p>
                    </div>
                  </div>
                  {resumeUploading ? (
                    <p className="font-mono text-xs text-accent">Uploading…</p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <a href={initialResumeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                        disabled={resumeBusy}
                      >
                        View PDF
                      </Button>
                    </a>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      leftIcon={<UploadCloud className="w-3.5 h-3.5" />}
                      loading={resumeUploading}
                      disabled={resumeBusy}
                      onClick={openResumePicker}
                    >
                      Replace
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      leftIcon={<X className="w-3.5 h-3.5" />}
                      loading={resumeDeleting}
                      disabled={resumeBusy}
                      onClick={handleDeleteResume}
                      className="text-danger border-danger/40 hover:bg-danger/10 hover:text-danger"
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="font-mono text-xs text-text-muted">No resume yet. PDF only, max 5 MB.</p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<UploadCloud className="w-3.5 h-3.5" />}
                    loading={resumeUploading}
                    disabled={resumeBusy}
                    onClick={openResumePicker}
                  >
                    Upload PDF
                  </Button>
                </div>
              )}

              {resumeError ? <p className="font-mono text-xs text-danger">{resumeError}</p> : null}
            </CardContent>
          </Card>

          {/* Change Password Card */}
          <Card className="border-border/80 bg-surface/90">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-accent font-mono text-xs font-semibold uppercase border-b border-border/80 pb-3">
                <LockKeyhole className="w-3.5 h-3.5" />
                <span>Change Password</span>
              </div>

              <form onSubmit={handleSubmitPassword(onSubmitPassword)} className="space-y-3.5">
                <Input
                  label="Current Password"
                  type="password"
                  required
                  error={passwordErrors.old_password?.message}
                  {...registerPassword('old_password')}
                />

                <Input
                  label="New Password"
                  type="password"
                  required
                  helperText="Minimum 8 characters"
                  error={passwordErrors.new_password?.message}
                  {...registerPassword('new_password')}
                />

                <Input
                  label="Confirm New Password"
                  type="password"
                  required
                  error={passwordErrors.confirm_password?.message}
                  {...registerPassword('confirm_password')}
                />

                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  loading={changePasswordMutation.isPending}
                  disabled={changePasswordMutation.isPending}
                  className="w-full justify-center font-mono text-xs mt-2"
                >
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default DashboardProfilePage;
