import React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, id, ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-xs font-bold tracking-wide text-slate-700"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            "w-full rounded-2xl border bg-slate-50/70 px-4 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-[background-color,border-color,box-shadow] duration-120 focus:bg-white focus:outline-none focus:ring-4 focus:ring-teal-600/15 focus:border-teal-600 min-h-[46px]",
            error ? "border-red-400 focus:border-red-500 focus:ring-red-500/15" : "border-slate-200 hover:border-slate-300",
            className
          )}
          {...props}
        />
        {hint && !error && <p className="mt-1.5 text-[11px] text-slate-500">{hint}</p>}
        {error && <p className="mt-1.5 text-xs font-semibold text-red-600">{error}</p>}
      </div>
    );
  }
);

Input.displayName = "Input";
