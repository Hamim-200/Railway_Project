"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { LayoutDashboard, LogOut, Menu, TrainFront, X } from "lucide-react"

import { UserAvatar } from "@/components/site/user-avatar"
import { authClient } from "@/lib/auth-client"
import { cn } from "@/lib/utils"
import { isStaffRole } from "@/lib/users"

const links = [
  { href: "/#search", label: "Find trains" },
  { href: "/#route-preview", label: "Your route" },
  { href: "/questions", label: "Your questions" },
]

const actionLinkClasses =
  "flex items-center gap-2 text-sm font-medium text-white/70 transition-colors hover:text-lime focus-visible:rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime"

const signOutClasses =
  "flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm font-medium text-white/80 transition-colors hover:border-lime/60 hover:text-lime focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime disabled:cursor-not-allowed disabled:opacity-60"

export function Navbar() {
  const router = useRouter()
  const pathname = usePathname()
  const { data: session, isPending } = authClient.useSession()
  const [menuOpen, setMenuOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const user = session?.user
  const role = (user as { role?: unknown } | undefined)?.role
  const isStaff = isStaffRole(role)
  const accountHref = isStaff ? "/dashboard" : "/dashboard/my-bookings"
  const accountLabel = isStaff ? "Dashboard" : "My bookings"

  useEffect(() => {
    if (!menuOpen) {
      return
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [menuOpen])

  async function handleSignOut() {
    if (signingOut) {
      return
    }

    setSigningOut(true)
    try {
      await authClient.signOut()
      setMenuOpen(false)
      router.replace("/")
      router.refresh()
    } catch {
      setSigningOut(false)
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-navy/80 text-white backdrop-blur-xl">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-blue via-lime to-blue"
      />
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-6 px-5 md:px-8">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-3 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime"
        >
          <span className="relative grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blue to-[#1F9D63] text-white shadow-lg shadow-blue/30">
            <TrainFront className="size-5" strokeWidth={2} aria-hidden="true" />
            <span
              aria-hidden="true"
              className="absolute -right-1 -bottom-1 size-2.5 rounded-full border-2 border-navy bg-lime"
            />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-heading text-lg leading-tight font-bold tracking-tight">
              Railway Express
            </span>
            <span className="block truncate text-xs text-white/60">
              Train tickets in Bangladesh
            </span>
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
          {links.map((link) => {
            const active = link.href === pathname

            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(actionLinkClasses, active && "text-lime")}
              >
                {link.label}
              </Link>
            )
          })}

          {isPending ? (
            <span
              aria-hidden="true"
              className="h-9 w-32 animate-pulse rounded-[2px] bg-white/10"
            />
          ) : user ? (
            <div className="flex items-center gap-4 border-l border-white/15 pl-6">
              {/* UC-002/UC-010: staff land in the staff console; passengers
                  get direct access to their own booking history. */}
              {user ? (
                <Link href={accountHref} className={actionLinkClasses}>
                  <LayoutDashboard className="size-4" aria-hidden="true" />
                  {accountLabel}
                </Link>
              ) : null}
              <span className="flex items-center gap-2.5">
                <UserAvatar name={user.name} image={user.image} />
                <span className="hidden max-w-36 truncate text-sm font-medium lg:block">
                  {user.name}
                </span>
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className={signOutClasses}
              >
                <LogOut className="size-4" aria-hidden="true" />
                {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </div>
          ) : (
            <Link
              href="/sign-in"
              prefetch={false}
              className="rounded-full border border-blue bg-blue px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue/25 transition-colors hover:bg-blue/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime"
            >
              Sign in
            </Link>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-2 md:hidden">
          {user ? (
            <Link
              href={accountHref}
              className="flex items-center gap-2 border border-white/25 px-3 py-2 text-sm font-medium text-white/85 transition-colors hover:border-white/50 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
            >
              <LayoutDashboard className="size-4" aria-hidden="true" />
              {accountLabel}
            </Link>
          ) : null}
          <button
            type="button"
            aria-label={
              menuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
            className="grid size-10 shrink-0 place-items-center border border-white/25 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
          >
            {menuOpen ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <nav
        id="mobile-navigation"
        aria-label="Mobile"
        hidden={!menuOpen}
        className="border-t border-white/10 bg-navy/95 px-5 pt-2 pb-5 backdrop-blur-xl md:hidden"
      >
        {links.map((link) => {
          const active = link.href === pathname

          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
              className={cn(
                "block border-b border-white/10 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime",
                active ? "text-lime" : "text-white/80"
              )}
            >
              {link.label}
            </Link>
          )
        })}

        {isPending ? (
          <span
            aria-hidden="true"
            className="mt-4 block h-10 w-full animate-pulse rounded-[2px] bg-white/10"
          />
        ) : user ? (
          <div className="mt-4 border-t border-white/10 pt-4">
            <div className="flex items-center gap-3">
              <UserAvatar
                name={user.name}
                image={user.image}
                className="size-10"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">
                  {user.name}
                </p>
                <p className="truncate text-xs text-white/60">{user.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className={`mt-4 w-full justify-center ${signOutClasses}`}
            >
              <LogOut className="size-4" aria-hidden="true" />
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        ) : (
          <Link
            href="/sign-in"
            prefetch={false}
            onClick={() => setMenuOpen(false)}
            className="mt-4 inline-block rounded-full border border-blue bg-blue px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
          >
            Sign in
          </Link>
        )}
      </nav>
    </header>
  )
}
