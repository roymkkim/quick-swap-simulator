import type { ReactNode, Ref } from 'react';
import type { Theme } from '@/layout-config';
import { cn } from '@/lib/utils';

/**
 * Side buttons, as distances from the top of the body. The body is 902px tall
 * for a 150mm phone, so 1mm is 6px.
 */
const SIDE_BUTTONS = [
  { side: 'left', top: 174, height: 34 },
  { side: 'left', top: 238, height: 64 },
  { side: 'left', top: 318, height: 64 },
  { side: 'right', top: 264, height: 102 },
] as const;

/**
 * An iPhone 17 Pro size phone: 6.3 inches, with a 402 by 874 point screen. Below the sm breakpoint the
 * frame disappears and the screen fills the viewport, as on a real phone.
 */
export function PhoneFrame({
  screenRef,
  theme,
  children,
}: {
  screenRef: Ref<HTMLDivElement>;
  theme: Theme;
  children: ReactNode;
}) {
  return (
    <div className="relative h-full w-full sm:h-auto sm:w-auto">
      {SIDE_BUTTONS.map(({ side, top, height }) => (
        <span
          key={`${side}-${top}`}
          aria-hidden="true"
          className="absolute hidden w-[5px] bg-[linear-gradient(90deg,#5d5e62,#9a9ba0_50%,#5d5e62)] sm:block"
          style={{
            top,
            height,
            [side]: -3,
            borderRadius: side === 'left' ? '2px 0 0 2px' : '0 2px 2px 0',
          }}
        />
      ))}
      {/* Metal band */}
      <div className="relative h-full w-full sm:h-auto sm:w-auto sm:rounded-[75px] sm:bg-[linear-gradient(135deg,#b9babe_0%,#6f7074_18%,#8d8e93_50%,#5c5d61_82%,#a6a7ac_100%)] sm:p-[4px] sm:shadow-[inset_0_0_2px_1px_rgba(255,255,255,0.35),0_32px_72px_rgba(0,0,0,0.6)]">
        {/* Black border around the display */}
        <div className="relative h-full w-full bg-black sm:h-auto sm:w-auto sm:rounded-[71px] sm:p-[9px]">
          {/* Covers the seam where the rounded screen clips the page. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[7px] z-30 hidden rounded-[64px] border-[3px] border-black sm:block"
          />
          <div
            ref={screenRef}
            className={cn(
              'relative flex h-full w-full flex-col overflow-hidden sm:h-[874px] sm:w-[402px] sm:rounded-[62px]',
              theme === 'light' ? 'bg-white' : 'bg-black',
            )}
          >
            {children}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-[14px] z-20 hidden h-[37px] w-[126px] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-[12px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)] sm:flex"
            >
              <span className="h-[12px] w-[12px] rounded-full bg-[radial-gradient(circle_at_40%_40%,#27324a_0%,#0d111b_55%,#05070b_100%)]" />
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute bottom-[8px] left-1/2 z-20 hidden h-[5px] w-[139px] -translate-x-1/2 rounded-full sm:block',
                theme === 'light' ? 'bg-black' : 'bg-white',
              )}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
