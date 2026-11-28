export default function Layout({ children }: LayoutProps<"/library">) {
  return <div className="shell workspace">{children}</div>;
}
