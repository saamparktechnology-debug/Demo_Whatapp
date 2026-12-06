"use client";

/**
 * Seamless WhatsApp-style chat doodle background pattern (message bubbles,
 * phone call, video camera, mic, double-check, send, smiley, lock, paperclip).
 * Renders cleanly in both light (white) and dark themes.
 */
export function WhatsAppDoodleBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden bg-gradient-to-br from-[#efeae2] via-[#f2f7f4] to-[#dcf4e6] dark:from-[#0b141a] dark:via-[#0f1c24] dark:to-[#0a231c]"
    >
      {/* Ambient 3D depth glow behind the center login card */}
      <div className="absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400/20 blur-3xl dark:bg-emerald-500/15" />

      <svg
        className="h-full w-full text-emerald-800/20 dark:text-emerald-300/20"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="wa-doodle-pattern"
            width="220"
            height="220"
            patternUnits="userSpaceOnUse"
          >
            {/* 1. Chat message bubble (top-left) */}
            <g transform="translate(16, 16) rotate(-12)" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              <path d="M8 11h8M8 14.5h5" />
            </g>

            {/* 2. Phone call handset (top-center) */}
            <g transform="translate(96, 14) rotate(14)" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z" />
            </g>

            {/* 3. WhatsApp-style circle + phone glyph (top-right) */}
            <g transform="translate(168, 20) rotate(-8)" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="14" cy="14" r="11" />
              <path d="M10.5 9.5c.3-.5.8-.5 1.1-.1l1.1 1.4c.2.3.2.7 0 1l-.6.7c.6 1.1 1.5 2 2.6 2.6l.7-.6c.3-.2.7-.2 1 0l1.4 1.1c.4.3.4.8-.1 1.1-.8.6-1.9.8-2.9.4-2.1-.8-4.1-2.8-4.9-4.9-.4-1-.2-2.1.4-2.7z" />
            </g>

            {/* 4. Paper plane / send (mid-left) */}
            <g transform="translate(22, 92) rotate(10)" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 2 11 13" />
              <path d="m22 2-7 20-4-9-9-4Z" />
            </g>

            {/* 5. Double checkmark read receipt (center) */}
            <g transform="translate(100, 88) rotate(-10)" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="m2 12 4 4L16 6" />
              <path d="m8 12 4 4 10-10" />
            </g>

            {/* 6. Video call camera (mid-right) */}
            <g transform="translate(168, 90) rotate(12)" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="6" width="14" height="12" rx="2" />
              <path d="m16 10 5-3v10l-5-3Z" />
            </g>

            {/* 7. Voice note microphone (bottom-left) */}
            <g transform="translate(20, 162) rotate(-15)" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="2" width="6" height="11" rx="3" />
              <path d="M5 10a7 7 0 0 0 14 0" />
              <path d="M12 17v4M8 21h8" />
            </g>

            {/* 8. Smiley emoji (bottom-center) */}
            <g transform="translate(98, 162) rotate(8)" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M8 14s1.5 2 4 2 4-2 4-2" />
              <line x1="9" y1="9" x2="9.01" y2="9" />
              <line x1="15" y1="9" x2="15.01" y2="9" />
            </g>

            {/* 9. Paperclip / attachment (bottom-right) */}
            <g transform="translate(172, 160) rotate(-14)" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#wa-doodle-pattern)" />
      </svg>
    </div>
  );
}
