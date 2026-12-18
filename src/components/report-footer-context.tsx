"use client";
import { createContext, useContext } from "react";

type ReportFooterSlots = { help: HTMLElement | null; analysis: HTMLElement | null };

export const ReportFooterContext = createContext<ReportFooterSlots | null>(null);
export const useReportFooter = (slot: keyof ReportFooterSlots = "help") => useContext(ReportFooterContext)?.[slot] ?? null;
