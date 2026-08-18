import { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "primary-inverted" | "secondary" | "outline";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

const variantClasses: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary-600",
  "primary-inverted": "bg-white text-primary border border-primary hover:bg-primary-50",
  secondary: "bg-secondary text-secondary-foreground hover:opacity-90",
  outline: "border border-neutral-200 text-neutral-900 bg-transparent hover:bg-neutral-50",
};

export function Button({ variant = "primary", className = "", children, ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
