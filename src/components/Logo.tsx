/**
 * The Taskmaster logo, for now a plain check mark. It's the same image as the browser tab
 * icon (public/favicon.svg). The name is always written beside it, so the image itself is
 * decorative.
 */
export function Logo({ size, className }: { size: number; className?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}favicon.svg`}
      alt=""
      width={size}
      height={size}
      className={className}
    />
  );
}
