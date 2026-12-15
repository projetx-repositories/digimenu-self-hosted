"use client";

import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
  getPaginationRowModel,
} from "@tanstack/react-table";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  ariaLabel?: string;
  tableClassName?: string;
}

export function DataTable<TData, TValue>({ columns, data, ariaLabel = "Résultats", tableClassName }: DataTableProps<TData, TValue>) {
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  if (data.length === 0) {
    return <p className="py-12 text-center text-sm text-slate-500">Aucun résultat</p>;
  }

  return (
    <div>
      <Table className={tableClassName} aria-label={ariaLabel}>
        <TableHeader className="bg-[#F7F7F5]">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <TableHead key={header.id} className={header.column.id === "actions" ? "text-right" : undefined}>
                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id} className="hover:bg-[#FCFCFA]">
              {row.getVisibleCells().map((cell) => (
                <TableCell
                  key={cell.id}
                  data-label={
                    typeof cell.column.columnDef.header === "string" &&
                    cell.column.id !== "name" &&
                    cell.column.id !== "actions"
                      ? cell.column.columnDef.header
                      : undefined
                  }
                  className={cell.column.id === "actions" ? "text-right" : undefined}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {table.getPageCount() > 1 && (
        <div className="flex items-center justify-between gap-3 border-t border-[#E8E6E0] px-4 py-3">
          <span className="text-xs tabular-nums text-slate-500">Page {table.getState().pagination.pageIndex + 1} sur {table.getPageCount()}</span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
              Précédent
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
              Suivant
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
