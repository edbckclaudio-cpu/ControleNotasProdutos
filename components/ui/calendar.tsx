"use client";
import * as React from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { cn } from "@/lib/utils";

type CalendarProps = React.ComponentProps<typeof DayPicker> & {
  highlightDates?: Date[];
};

export function Calendar({ className, highlightDates = [], ...props }: CalendarProps) {
  const modifiers = {
    highlighted: highlightDates,
  };
  const footer: React.ReactNode = undefined;

  const formatCaption = (date: Date) => {
    return date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  };

  return (
    <DayPicker
      className={cn("p-2", className)}
      modifiers={modifiers}
      modifiersClassNames={{ highlighted: "bg-yellow-300 text-black" }}
      formatters={{ formatCaption }}
      {...props}
    />
  );
}