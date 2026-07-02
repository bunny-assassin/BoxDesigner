'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useProjectStore } from '@/store/useProjectStore';
import UnitControls from '@/components/UnitControls';

const links = [
  { href: '/drivers', label: 'Driver Library' },
  { href: '/simulate', label: 'Simulation' },
  { href: '/planner', label: 'Box Planner' },
  { href: '/export', label: 'Export' },
];

export default function NavBar() {
  const pathname = usePathname();
  const driver = useProjectStore((s) => s.driver);
  const projectName = useProjectStore((s) => s.projectName);

  return (
    <header className="sticky top-0 z-30 border-b border-base-600 bg-base-800/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] items-center gap-6 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold text-slate-100">
          <span className="grid h-7 w-7 place-items-center rounded bg-accent text-white">◈</span>
          <span className="hidden sm:inline">Enclosure Designer</span>
        </Link>

        <nav className="flex items-center gap-1">
          {links.map((l) => {
            const active = pathname === l.href || pathname?.startsWith(l.href + '/');
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`tab ${active ? 'tab-active' : 'tab-inactive'}`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3 text-sm">
          <UnitControls />
          <span className="hidden text-slate-400 md:inline">{projectName}</span>
          {driver ? (
            <span className="chip">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {driver.manufacturer ? `${driver.manufacturer} ` : ''}
              {driver.name}
            </span>
          ) : (
            <span className="chip text-slate-400">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              No driver selected
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
