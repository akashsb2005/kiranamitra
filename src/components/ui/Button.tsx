import React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-[transform,background-color,opacity] duration-75 active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 select-none cursor-pointer",
          {
            "bg-teal-700 text-white hover:bg-teal-800 shadow-sm": variant === "primary",
            "bg-amber-500 text-white hover:bg-amber-600 shadow-sm": variant === "secondary",
            "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50": variant === "outline",
            "bg-red-600 text-white hover:bg-red-700 shadow-sm": variant === "danger",
            "text-slate-700 hover:bg-slate-100": variant === "ghost",
          },
          {
            "px-3 py-2 text-xs min-h-[36px]": size === "sm",
            "px-4 py-2.5 text-sm min-h-[44px]": size === "md",
            "px-5 py-3 text-base min-h-[50px]": size === "lg",
          },
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

