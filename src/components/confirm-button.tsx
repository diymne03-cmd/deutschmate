"use client";

import { Button } from "@/components/ui/button";

/** Submit button that asks before submitting its form (for destructive actions). */
export function ConfirmButton({ message, ...props }: { message: string } & React.ComponentProps<typeof Button>) {
  return (
    <Button
      type="submit"
      {...props}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    />
  );
}
