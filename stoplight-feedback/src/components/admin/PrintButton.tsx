"use client";
import { Printer } from "lucide-react";

/** Prints the page (or saves it as PDF). Always prints in light mode so charts and text stay readable on paper. */
export function PrintButton({ label = "Print / save as PDF" }: { label?: string }) {
  function go() {
    const root = document.documentElement;
    const wasDark = root.classList.contains("adm-dark");
    root.classList.remove("adm-dark");
    setTimeout(() => { window.print(); if (wasDark) root.classList.add("adm-dark"); }, 80);
  }
  return <button type="button" onClick={go} className="btn-outline btn-sm no-print"><Printer className="h-3.5 w-3.5" aria-hidden /> {label}</button>;
}
