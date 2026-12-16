import { cn } from '../../utils/cn';

export function CmdPrompt({ children }) {
  return <span className="vk-cmd-prompt">{children}</span>;
}

export function CmdKeyword({ children }) {
  return <span className="vk-cmd-keyword">{children}</span>;
}

export function CmdString({ children }) {
  return <span className="vk-cmd-string">{children}</span>;
}

export function CmdOperator({ children }) {
  return <span className="vk-cmd-operator">{children}</span>;
}

export function CmdFlag({ children }) {
  return <span className="vk-cmd-flag">{children}</span>;
}

export function CmdGlob({ children }) {
  return <span className="vk-cmd-glob">{children}</span>;
}

export function SectionKicker({ icon: Icon, index, label }) {
  return (
    <div className="vk-section-kicker flex items-center gap-2 font-mono text-xs uppercase tracking-widest">
      {Icon ? <Icon className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden /> : null}
      <span className="vk-cmd-comment">
        <span className="vk-cmd-comment-mark">//</span>{' '}
        <span className="vk-cmd-comment-index">{index}.</span>{' '}
        <span className="vk-cmd-comment-label">{label}</span>
      </span>
    </div>
  );
}

export function SectionDescription({ children, className }) {
  return (
    <p className={cn('text-sm font-mono vk-cmd-comment', className)}>
      <span className="vk-cmd-comment-mark">//</span> {children}
    </p>
  );
}

export function SectionTitle({ as: Tag = 'h2', className, children }) {
  return (
    <Tag
      className={cn(
        'vk-section-title font-mono text-2xl sm:text-3xl font-bold text-text leading-snug tracking-tight',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function SectionSubheading({ className, children }) {
  return (
    <h3
      className={cn(
        'vk-section-title font-mono text-lg sm:text-xl font-bold text-text flex items-center gap-2 leading-snug',
        className,
      )}
    >
      {children}
    </h3>
  );
}

/** IPython / REPL-style primary heading */
export function ReplHeading({ children, className }) {
  return (
    <SectionTitle className={className}>
      <CmdPrompt>{'>>>'}</CmdPrompt> {children}
    </SectionTitle>
  );
}

/** Bash-style primary heading: `$ command ...` */
export function ShellHeading({ children, className }) {
  return (
    <SectionTitle className={className}>
      <CmdPrompt>$</CmdPrompt> {children}
    </SectionTitle>
  );
}

export function ShellTabLabel({ command, flag }) {
  return (
    <span className="font-mono">
      <CmdPrompt>$</CmdPrompt> <CmdKeyword>{command}</CmdKeyword> <CmdFlag>{flag}</CmdFlag>
    </span>
  );
}