interface EvieLogoProps {
  size?: number;
  className?: string;
}

export function EvieLogo({ size = 28, className = '' }: EvieLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#141413" />
      <rect
        x="4"
        y="4"
        width="24"
        height="24"
        rx="4.5"
        stroke="#F8F8F7"
        strokeOpacity="0.16"
        strokeWidth="1"
      />
      <path d="M20.5 4H25V14.2L22.75 12.2L20.5 14.2V4Z" fill="#C83E2B" />
      <rect x="8.5" y="9" width="2.5" height="14" rx="0.75" fill="#F8F8F7" />
      <rect x="8.5" y="9" width="9.5" height="2.4" rx="0.75" fill="#F8F8F7" />
      <rect x="8.5" y="14.8" width="7.8" height="2.3" rx="0.75" fill="#F8F8F7" />
      <rect x="8.5" y="20.6" width="10.5" height="2.4" rx="0.75" fill="#F8F8F7" />
      <path
        d="M22.75 18.2L23.45 20.1L25.35 20.8L23.45 21.5L22.75 23.4L22.05 21.5L20.15 20.8L22.05 20.1L22.75 18.2Z"
        fill="#E8C468"
      />
    </svg>
  );
}
