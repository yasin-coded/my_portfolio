import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import * as z from 'zod';
import { KeyRound, LockKeyhole, Save, UserCog } from 'lucide-react';
import { toast } from 'sonner';
import {
  useAccount,
  useUpdateAccount,
  useChangePassword,
} from '../../hooks/useDashboardData';
import { useAuth } from '../../context/AuthContext';
import { OWNER_LOGIN_PATH } from '../../routes/routePaths';
import { Card, CardContent } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Skeleton from '../../components/ui/Skeleton';
import { handleServerFormErrors } from '../../utils/formErrors';

const emailSchema = z.object({
  email: z.string().email('Invalid email address'),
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

export function DashboardAccountSettingsPage() {
  const navigate = useNavigate();
  const { logout, refreshUser } = useAuth();
  const { data: account, isLoading } = useAccount();
  const updateAccountMutation = useUpdateAccount();
  const changePasswordMutation = useChangePassword();

  const {
    register: registerEmail,
    handleSubmit: handleSubmitEmail,
    reset: resetEmail,
    setError: setEmailError,
    formState: { errors: emailErrors },
  } = useForm({
    defaultValues: { email: '' },
  });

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

  useEffect(() => {
    if (account?.email) {
      resetEmail({ email: account.email });
    }
  }, [account, resetEmail]);

  const onSubmitEmail = async (values) => {
    const parsed = emailSchema.safeParse(values);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) => {
        setEmailError(issue.path[0], { type: 'manual', message: issue.message });
      });
      return;
    }

    try {
      await updateAccountMutation.mutateAsync({ email: values.email });
      await refreshUser();
      toast.success('Account email updated.');
    } catch (err) {
      handleServerFormErrors(err, setEmailError, 'Failed to update email.');
    }
  };

  const onSubmitPassword = async (values) => {
    const parsed = passwordSchema.safeParse(values);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) => {
        setPasswordError(issue.path[0], { type: 'manual', message: issue.message });
      });
      return;
    }

    try {
      await changePasswordMutation.mutateAsync({
        old_password: values.old_password,
        new_password: values.new_password,
      });
      toast.success('Password updated. Sign in again with your new password.');
      resetPassword();
      await logout();
      navigate(OWNER_LOGIN_PATH, { replace: true });
    } catch (err) {
      handleServerFormErrors(err, setPasswordError, 'Failed to change password.');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-2xl">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="font-mono text-lg font-bold text-text flex items-center gap-2">
        <UserCog className="w-5 h-5 text-accent" />
        <span>Account Settings</span>
      </h1>
      <p className="font-mono text-xs text-text-muted">
        Django owner login for this dashboard (separate from Django Admin at /django-controls/).
      </p>

      <Card className="border-border/80 bg-surface/90">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-accent font-mono text-xs font-semibold uppercase border-b border-border/80 pb-3">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Owner identity</span>
          </div>

          <Input
            label="Username"
            value={account?.username || ''}
            readOnly
            disabled
            helperText="Login username cannot be changed from the dashboard."
          />

          <form onSubmit={handleSubmitEmail(onSubmitEmail)} className="space-y-4">
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              error={emailErrors.email?.message}
              {...registerEmail('email')}
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              leftIcon={<Save className="w-3.5 h-3.5" />}
              loading={updateAccountMutation.isPending}
              disabled={updateAccountMutation.isPending}
            >
              Save email
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-border/80 bg-surface/90">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-accent font-mono text-xs font-semibold uppercase border-b border-border/80 pb-3">
            <LockKeyhole className="w-3.5 h-3.5" />
            <span>Change password</span>
          </div>
          <p className="font-mono text-[11px] text-text-muted">
            Uses the same credentials as your Django superuser. Other sessions are signed out after a password change.
          </p>

          <form onSubmit={handleSubmitPassword(onSubmitPassword)} className="space-y-3.5">
            <Input
              label="Current password"
              type="password"
              autoComplete="current-password"
              error={passwordErrors.old_password?.message}
              {...registerPassword('old_password')}
            />
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              helperText="Must meet Django password strength rules."
              error={passwordErrors.new_password?.message}
              {...registerPassword('new_password')}
            />
            <Input
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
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
              Update password
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default DashboardAccountSettingsPage;