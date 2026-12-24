import { ReactNode } from "react";

export default function Container({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`mx-auto w-full min-w-0 max-w-7xl px-5 sm:px-8 ${className}`}>{children}</div>;
}
