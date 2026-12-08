export default function NotesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <link rel="preload" as="image" href="/notes-water-bg.png" fetchPriority="high" />
      {children}
    </>
  );
}
