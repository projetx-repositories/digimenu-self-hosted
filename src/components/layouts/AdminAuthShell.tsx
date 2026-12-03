import type { ReactNode } from "react";

interface AdminAuthShellProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Fixed administrator-only shell. It never inherits a restaurant client theme. */
const AdminAuthShell = ({ title, description, children, footer }: AdminAuthShellProps) => (
  <main
    className="admin-theme-root relative grid min-h-svh place-items-center overflow-hidden bg-[#F7F7F5] px-4 py-8 text-slate-950 sm:px-6"
    data-testid="admin-auth-shell"
  >
    <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[#722F37]" />
    <section className="w-full max-w-md rounded-2xl border border-[#E8E6E0] bg-[#FCFCFA] p-6 shadow-[0_18px_40px_rgb(41_37_32_/_0.08)] sm:p-8">
      <header className="border-b border-[#E8E6E0] pb-5">
        <p className="text-sm font-medium text-[#8B6A16]">DigiMenu</p>
        <h1 className="mt-2 font-heading text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
      </header>

      <div className="pt-6">{children}</div>
      {footer ? <footer className="mt-6 border-t border-[#E8E6E0] pt-5">{footer}</footer> : null}
    </section>
  </main>
);

export default AdminAuthShell;
