export default function HomePage() {
  return (
    <section className="mx-auto max-w-3xl rounded-xl border border-[#E2E8F0] bg-white p-8 shadow-xs sm:p-12">
      <p className="mb-3 inline-flex rounded-full bg-[#16A078]/10 px-3 py-1 text-xs font-semibold tracking-wide text-[#16A078] uppercase">
        Milestone 1 · Foundation &amp; Auth Shell
      </p>
      <h1 className="text-3xl font-semibold tracking-tight text-[#10243A] sm:text-4xl">
        Your Network. Your Clients. Your Commission.
      </h1>
      <p className="mt-4 text-base leading-relaxed text-[#475569]">
        Authentication, RBAC, and mandatory admin TOTP MFA shell powered by NestJS{' '}
        <code className="rounded bg-[#F5F7FA] px-1.5 py-0.5 text-sm text-[#10243A]">
          /api/v1
        </code>
        . Public catalog pages, project mandates, lead submission, and commission ledger
        follow in upcoming milestones.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <a
          href="/register"
          className="rounded-lg bg-[#16A078] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#128966]"
        >
          Register as Partner
        </a>
        <a
          href="/login"
          className="rounded-lg border border-[#E2E8F0] bg-white px-5 py-2.5 text-sm font-medium text-[#10243A] hover:bg-[#F5F7FA]"
        >
          Sign in
        </a>
        <a
          href="/admin/mfa"
          className="rounded-lg border border-[#10243A]/20 bg-[#10243A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#10243A]/90"
        >
          Admin MFA Verification
        </a>
      </div>
    </section>
  );
}
