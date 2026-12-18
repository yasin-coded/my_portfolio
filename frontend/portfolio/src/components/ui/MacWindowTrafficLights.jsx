import { cn } from '../../utils/cn';

/** Decorative macOS window chrome only — not interactive. */
export function MacWindowTrafficLights({ className }) {
  return (
    <div className={cn('vk-mac-traffic', className)} aria-hidden="true">
      <span className="vk-mac-traffic__dot vk-mac-traffic__dot--close" />
      <span className="vk-mac-traffic__dot vk-mac-traffic__dot--minimize" />
      <span className="vk-mac-traffic__dot vk-mac-traffic__dot--zoom" />
    </div>
  );
}

export default MacWindowTrafficLights;