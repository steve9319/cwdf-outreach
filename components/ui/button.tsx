import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
  {
    variants: {
      variant: {
        default: "bg-navy text-white hover:bg-navy-2",
        leaf: "bg-leaf text-white hover:bg-leaf/90",
        outline: "border-2 border-navy bg-white text-navy hover:bg-navy/5",
        ghost: "bg-transparent text-navy hover:bg-navy/5",
        danger: "bg-banner text-white hover:bg-banner/90",
      },
      size: {
        default: "w-full",
        auto: "w-auto",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
