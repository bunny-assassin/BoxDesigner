import './globals.css';
import NavBar from '@/components/NavBar';

export const metadata = {
  title: 'Speaker Enclosure Designer',
  description:
    'Open-source, browser-based speaker enclosure design & planning tool — a modern WinISD replacement.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <NavBar />
        <main className="mx-auto max-w-[1600px] px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
