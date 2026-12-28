import type { ButtonHTMLAttributes, ReactNode } from "react";

const base =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800 disabled:cursor-not-allowed disabled:opacity-50";

export const buttonStyles = {
  primary: `${base} bg-green-900 text-white hover:bg-green-800`,
  secondary: `${base} border border-stone-300 bg-white hover:bg-stone-100`,
  danger: `${base} text-red-800 hover:bg-red-50`,
};

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonStyles }) {
  return <button type={type} className={`${buttonStyles[variant]} ${className}`} {...props} />;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-red-900">
      {children}
    </p>
  );
}

export function Loading() {
  return (
    <p role="status" className="py-16 text-center text-stone-600">
      Loading…
    </p>
  );
}

export const inputStyles =
  "mt-1 block min-h-11 w-full rounded-lg border border-stone-400 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-green-800";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is passed as children
    <label className="block font-medium">
      {label}
      {children}
    </label>
  );
}
