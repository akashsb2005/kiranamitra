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
          "inline-flex items-center justify-center gap-2 rounded-2xl font-bold tracking-[-0.01em] transition-[transform,background-color,box-shadow,opacity] duration-120 active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 select-none cursor-pointer",
          {
            "bg-gradient-to-b from-teal-600 to-teal-700 text-white hover:from-teal-500 hover:to-teal-700 shadow-[0_6px_16px_-6px_rgba(15,118,110,0.65),inset_0_1px_0_rgba(255,255,255,0.22)]":
              variant === "primary",
            "bg-gradient-to-b from-amber-400 to-orange-500 text-white hover:from-amber-400 hover:to-orange-600 shadow-[0_6px_16px_-6px_rgba(234,88,12,0.55),inset_0_1px_0_rgba(255,255,255,0.28)]":
              variant === "secondary",
            "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 hover:border-slate-300 shadow-[0_2px_6px_-2px_rgba(15,23,42,0.08)]":
              variant === "outline",
            "bg-gradient-to-b from-red-500 to-red-600 text-white hover:from-red-500 hover:to-red-700 shadow-[0_6px_16px_-6px_rgba(220,38,38,0.55),inset_0_1px_0_rgba(255,255,255,0.2)]":
              variant === "danger",
            "text-slate-700 hover:bg-slate-100/90": variant === "ghost",
          },
          {
            "px-3 py-1.5 text-xs min-h-[36px] rounded-xl": size === "sm",
            "px-4 py-2.5 text-sm min-h-[44px]": size === "md",
            "px-5 py-3 text-[15px] min-h-[52px]": size === "lg",
          },
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";
