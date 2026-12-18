"use client";

import { useFormStatus } from "react-dom";

export interface PendingSubmitButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  pendingText?: React.ReactNode;
}

/**
 * Form submit button that reflects React `useFormStatus()` pending state with editorial press feedback.
 */
export function PendingSubmitButton({
  pendingText,
  children,
  disabled,
  className,
  type = "submit",
  ...rest
}: PendingSubmitButtonProps) {
  const { pending } = useFormStatus();
  const isDisabled = Boolean(disabled || pending);

  const combinedClassName = [
    "transition-editorial active:scale-[0.97]",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={pending || undefined}
      className={combinedClassName}
      {...rest}
    >
      {pending && pendingText !== undefined ? pendingText : children}
    </button>
  );
}
