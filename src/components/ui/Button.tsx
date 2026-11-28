import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost";

export function ButtonLink({
  href,
  variant = "secondary",
  children,
  ...rest
}: { href: string; variant?: ButtonVariant; children: ReactNode } & Omit<
  ComponentProps<typeof Link>,
  "href" | "className"
>) {
  return (
    <Link href={href} className={`btn btn-${variant}`} {...rest}>
      {children}
    </Link>
  );
}

export function Button({
  variant = "secondary",
  type = "button",
  children,
  ...rest
}: { variant?: ButtonVariant } & Omit<ComponentProps<"button">, "className">) {
  return (
    <button type={type} className={`btn btn-${variant}`} {...rest}>
      {children}
    </button>
  );
}
