import { useMemo, useState } from 'react';
import Button from '../ui/Button';
import { cn } from '../../utils/cn';

function splitBio(raw) {
  const text = (raw || '').trim();
  if (!text) return { preview: '', rest: '', canCollapse: false };

  const paragraphs = text.split(/\n\n+/).filter(Boolean);
  if (paragraphs.length > 1) {
    return {
      preview: paragraphs[0],
      rest: paragraphs.slice(1).join('\n\n'),
      canCollapse: true,
    };
  }

  const lines = text.split(/\r?\n/);
  if (lines.length > 4) {
    return {
      preview: lines.slice(0, 4).join('\n'),
      rest: lines.slice(4).join('\n'),
      canCollapse: true,
    };
  }

  return { preview: text, rest: '', canCollapse: false };
}

export function CollapsibleBio({ text, className = '' }) {
  const [expanded, setExpanded] = useState(false);
  const { preview, rest, canCollapse } = useMemo(() => splitBio(text), [text]);

  if (!text) return null;

  return (
    <div className={className}>
      <p className="text-text/90 leading-relaxed font-sans text-base sm:text-lg whitespace-pre-line">
        {preview}
      </p>

      {canCollapse ? (
        <>
          <div
            className={cn(
              'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
              expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
            )}
          >
            <div className="overflow-hidden min-h-0">
              <p
                className={cn(
                  'text-text/90 leading-relaxed font-sans text-base sm:text-lg whitespace-pre-line pt-3',
                  'transition-opacity duration-300 motion-reduce:transition-none',
                  expanded ? 'opacity-100' : 'opacity-0',
                )}
              >
                {rest}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-3 font-mono text-xs text-accent px-0 hover:bg-transparent"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
          >
            {expanded ? 'Show less' : 'Read full bio'}
          </Button>
        </>
      ) : null}
    </div>
  );
}

export default CollapsibleBio;