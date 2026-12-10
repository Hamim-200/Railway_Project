export function DashboardPageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker: string
  title: string
  description: string
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-[0.18em] text-blue uppercase">
          {kicker}
        </p>
        <h1 className="mt-2 font-heading text-3xl font-bold tracking-[-0.035em] text-navy md:text-4xl">
          {title}
        </h1>
        <span
          aria-hidden="true"
          className="mt-3 block h-1 w-12 rounded-full bg-gradient-to-r from-blue to-lime"
        />
        <p className="mt-3 text-sm leading-6 text-navy/65">{description}</p>
      </div>
      {actions ? <div className="shrink-0">{actions}</div> : null}
    </div>
  )
}
