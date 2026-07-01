import Link from 'next/link';

const features = [
  {
    href: '/drivers',
    title: 'Driver Library',
    desc: 'Browse, search, add, and import drivers with full Thiele/Small parameters. Backed by Firestore.',
    icon: '▤',
  },
  {
    href: '/simulate',
    title: 'Simulation',
    desc: 'Sealed, vented, bandpass & passive-radiator modeling with SPL, excursion, impedance, group delay, port velocity and EQ.',
    icon: '∿',
  },
  {
    href: '/planner',
    title: 'Box Planner',
    desc: 'Turn a target volume + space constraints into a full cut list with a live 3D preview and bracing suggestions.',
    icon: '⬒',
  },
  {
    href: '/export',
    title: 'Export',
    desc: 'Download a PDF report, DXF & SVG cut sheets, frequency-response CSV, and a portable project JSON.',
    icon: '⭳',
  },
];

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section className="card card-pad">
        <div className="flex flex-col gap-3">
          <span className="text-xs font-medium uppercase tracking-widest text-accent-bright">
            Open-source · Runs in the browser
          </span>
          <h1 className="text-3xl font-bold text-slate-100 sm:text-4xl">
            Speaker Enclosure Design Tool
          </h1>
          <p className="max-w-3xl text-slate-300">
            A modern, full-featured replacement for WinISD that runs anywhere. Model your driver in
            sealed, vented, bandpass, or passive-radiator enclosures, plan the box, and export
            build-ready cut sheets — no installation required.
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link href="/drivers" className="btn-primary">
              Pick a driver →
            </Link>
            <Link href="/simulate" className="btn-ghost">
              Go to simulation
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <Link key={f.href} href={f.href} className="card card-pad transition-colors hover:border-accent">
            <div className="mb-2 text-2xl text-accent-bright">{f.icon}</div>
            <h2 className="mb-1 font-semibold text-slate-100">{f.title}</h2>
            <p className="text-sm text-slate-400">{f.desc}</p>
          </Link>
        ))}
      </section>

      <section className="card card-pad">
        <h2 className="mb-2 font-semibold text-slate-100">Suggested workflow</h2>
        <ol className="list-inside list-decimal space-y-1 text-sm text-slate-300">
          <li>Select or add a driver in the Driver Library.</li>
          <li>Choose an enclosure type and tune volume, port, and EQ in Simulation.</li>
          <li>Send the target volume to the Box Planner to generate a cut list and 3D preview.</li>
          <li>Export a PDF report, DXF/SVG cut sheets, and a project file.</li>
        </ol>
      </section>
    </div>
  );
}
