"use client";
import { createContext, useContext } from "react";

export const ReportFooterContext = createContext<HTMLElement | null>(null);
export const useReportFooter = () => useContext(ReportFooterContext);
