type UrbsLogoProps = {
  className?: string;
};

export function UrbsLogo({ className }: UrbsLogoProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 160 160"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.82">
        <path d="M12 111 80 81l68 30-68 37-68-37Z" />
        <path d="M22 106c31-14 85-14 116 0" />
        <path d="M34 117c26-12 66-12 92 0" />
        <path d="M50 126c18-8 42-8 60 0" />
        <path d="M39 99c10 17 24 31 41 49" />
        <path d="M58 89c7 19 15 39 22 59" />
        <path d="M80 81v67" />
        <path d="M102 89c-7 19-15 39-22 59" />
        <path d="M121 99c-10 17-24 31-41 49" />
      </g>
      <path
        d="M80 8c-25.4 0-46 20.6-46 46 0 29.4 46 67 46 67s46-37.6 46-67C126 28.6 105.4 8 80 8Z"
        fill="var(--logo-cutout, #081322)"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle
        cx="80"
        cy="54"
        r="16"
        fill="var(--logo-cutout, #081322)"
        stroke="currentColor"
        strokeWidth="3.5"
      />
    </svg>
  );
}
