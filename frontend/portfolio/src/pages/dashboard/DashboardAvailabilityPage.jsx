import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Circle, Save, Briefcase } from 'lucide-react';
import { toast } from 'sonner';
import api from '../../api/axios';
import { Card, CardContent } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Skeleton from '../../components/ui/Skeleton';
import { parseIsAvailableForHire } from '../../utils/profileAvailability';
import { cn } from '../../utils/cn';

export function DashboardAvailabilityPage() {
  const queryClient = useQueryClient();
  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => (await api.get('/profile/')).data,
  });

  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (profile) {
      setAvailable(parseIsAvailableForHire(profile.is_available_for_hire));
    }
  }, [profile]);

  const saveMutation = useMutation({
    mutationFn: async (nextValue) => {
      const res = await api.patch('/profile/', { is_available_for_hire: nextValue });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['profile'], data);
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      toast.success('Availability updated on the public site.');
    },
    onError: () => {
      toast.error('Could not save availability. Try again.');
    },
  });

  const onSave = () => {
    saveMutation.mutate(available);
  };

  if (isLoading) {
    return <Skeleton className="h-40 w-full max-w-lg" />;
  }

  return (
    <div className="space-y-6 max-w-lg min-w-0">
      <h1 className="font-mono text-lg font-bold text-text flex items-center gap-2">
        <Briefcase className="w-5 h-5 text-accent" />
        Availability
      </h1>
      <p className="font-mono text-xs text-text-muted">
        Controls the public header availability control and hero open-to-work badge.
      </p>

      <Card className="border-border/80 bg-surface/90">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2 font-mono text-xs">
            <Circle
              className={cn('w-3 h-3 fill-current', available ? 'text-success' : 'text-danger')}
            />
            <span className="text-text font-semibold">
              {available ? 'Open for Opportunities' : 'Not Available'}
            </span>
          </div>

          <label className="flex items-center gap-3 font-mono text-sm cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              className="w-4 h-4 accent-accent"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
            />
            <span>Available for opportunities</span>
          </label>

          <Button
            type="button"
            variant="primary"
            size="sm"
            leftIcon={<Save className="w-3.5 h-3.5" />}
            loading={saveMutation.isPending}
            disabled={saveMutation.isPending}
            onClick={onSave}
            className="w-full sm:w-auto"
          >
            Save availability
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default DashboardAvailabilityPage;