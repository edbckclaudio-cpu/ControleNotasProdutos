"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

type EmailState = {
  email: string | null;
  setEmail: (email: string) => void;
  clearEmail: () => void;
};

export const useEmailStore = create<EmailState>()(
  persist(
    (set) => ({
      email: null,
      setEmail: (email: string) => set({ email }),
      clearEmail: () => set({ email: null }),
    }),
    {
      name: "controle-notas-email",
    }
  )
);