import AuthForm from "@/components/auth/AuthForm";

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  return <AuthForm next={typeof next === "string" ? next : undefined} />;
}
