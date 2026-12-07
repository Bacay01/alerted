// Full-screen on every device: phone, tablet and laptop.
export default function AppShell({ children }) {
  return <div className="relative h-svh w-full overflow-hidden bg-night">{children}</div>;
}
