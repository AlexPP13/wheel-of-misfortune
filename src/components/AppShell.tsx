import type { ReactNode } from 'react'
import { version } from '../../package.json'

type AppShellProps = {
  children: ReactNode
}

function AppShell({ children }: AppShellProps) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="pointer-events-none absolute inset-0 -z-20 overflow-hidden">
        <div className="aurora aurora-a" />
        <div className="aurora aurora-b" />
        <div className="aurora aurora-c" />
        <div className="grid-haze" />
      </div>
      {children}
      <footer className="mt-auto pt-4 text-right text-xs text-amber-100/85 tabular-nums">
        Version {version}
      </footer>
    </main>
  )
}

export default AppShell
