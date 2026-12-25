import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { cn } from '../../utils/cn';
import Button from '../ui/Button';
import {
  formatProjectImageTotal,
  MAX_ADDITIONAL_PROJECT_IMAGES,
} from '../../utils/projectSlides';

const ACCEPT = '.jpg,.jpeg,.png,.webp';

function readFilePreview(file) {
  return URL.createObjectURL(file);
}

export function ProjectScreenshotsField({
  value,
  onChange,
  error = null,
  disabled = false,
  hasCover = false,
}) {
  const [previews, setPreviews] = useState(value);

  useEffect(() => {
    setPreviews(value);
  }, [value]);

  const items = previews?.items ?? [];
  const count = items.length;

  const revokeUrls = (list) => {
    list.forEach((item) => {
      if (item.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
  };

  useEffect(() => () => revokeUrls(items), [items]);

  const emit = (nextItems) => {
    const next = { items: nextItems, removeIds: previews?.removeIds ?? [] };
    onChange?.(next);
  };

  const handleAddFiles = (event) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;

    const room = MAX_ADDITIONAL_PROJECT_IMAGES - count;
    const picked = files.slice(0, Math.max(room, 0));
    const next = [
      ...items,
      ...picked.map((file, fileIndex) => ({
        key: `new-${Date.now()}-${fileIndex}`,
        kind: 'new',
        file,
        previewUrl: readFilePreview(file),
      })),
    ];
    emit(next);
  };

  const removeAt = (idx) => {
    const target = items[idx];
    let removeIds = [...(previews?.removeIds ?? [])];
    if (target?.kind === 'existing' && target.id) {
      removeIds.push(target.id);
    }
    const nextItems = items.filter((_, i) => i !== idx);
    if (target?.previewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(target.previewUrl);
    }
    onChange?.({ items: nextItems, removeIds });
  };

  const move = (idx, direction) => {
    const next = [...items];
    const swap = idx + direction;
    if (swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    emit(next);
  };

  const helper = useMemo(() => {
    if (!hasCover) return 'Add cover first (max 5 images total).';
    return formatProjectImageTotal(true, count);
  }, [count, hasCover]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="font-mono text-xs font-medium text-text-muted">
          Additional images <span className="text-text-muted/80">({helper})</span>
        </label>
        <label
          className={cn(
            (count >= MAX_ADDITIONAL_PROJECT_IMAGES || !hasCover) &&
              'pointer-events-none opacity-50',
          )}
        >
          <input
            type="file"
            accept={ACCEPT}
            multiple
            className="sr-only"
            disabled={
              disabled || !hasCover || count >= MAX_ADDITIONAL_PROJECT_IMAGES
            }
            onChange={handleAddFiles}
          />
          <span className="inline-flex cursor-pointer items-center gap-1 rounded border border-border bg-surface-2 px-2 py-1 font-mono text-[10px] text-text hover:border-accent">
            <Plus className="h-3 w-3" aria-hidden />
            Add
          </span>
        </label>
      </div>

      {error ? (
        <p className="font-mono text-xs text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <ul className="space-y-2">
        {items.map((item, idx) => (
          <li
            key={item.key}
            className="flex items-center gap-2 rounded-md border border-border/70 bg-surface-2/50 p-2"
          >
            <img
              src={item.previewUrl}
              alt=""
              className="h-14 w-24 shrink-0 rounded object-cover border border-border/60"
            />
            <span className="flex-1 font-mono text-[10px] text-text-muted">
              {item.kind === 'existing' ? `image #${item.id}` : item.file?.name}
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Move image up"
                disabled={disabled || idx === 0}
                onClick={() => move(idx, -1)}
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Move image down"
                disabled={disabled || idx === items.length - 1}
                onClick={() => move(idx, 1)}
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Remove additional image"
                disabled={disabled}
                onClick={() => removeAt(idx)}
              >
                <Trash2 className="h-3.5 w-3.5 text-danger" />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      {count === 0 ? (
        <p className="font-mono text-[10px] text-text-muted">
          Optional, up to 4. Shown after cover in the slideshow.
        </p>
      ) : null}
    </div>
  );
}

export { appendProjectScreenshotFormData } from '../../utils/projectScreenshotFormData';

export default ProjectScreenshotsField;