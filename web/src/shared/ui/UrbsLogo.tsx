import "./urbs-logo.css";

export function UrbsLogo({ className }: { className?: string }) {
  return (
    <span className={className ? `urbs-logo ${className}` : "urbs-logo"} aria-hidden="true">
      <img src={`${import.meta.env.BASE_URL}logo-urbs.png`} alt="" width="1600" height="1343" />
    </span>
  );
}
