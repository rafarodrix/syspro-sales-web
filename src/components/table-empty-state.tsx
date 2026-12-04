import { FeedbackState } from "@/components/feedback-state";
import type { ReactNode } from "react";
import { TableCell, TableRow } from "@/components/ui/table";

export function TableEmptyState({
  colSpan,
  title,
  description,
  action,
}: {
  colSpan: number;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan} className="whitespace-normal p-0">
        <FeedbackState variant="empty" title={title} description={description} action={action} compact />
      </TableCell>
    </TableRow>
  );
}
