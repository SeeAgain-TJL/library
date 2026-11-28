import AuthForm from "@/components/auth/AuthForm";

export default async function Register({
  searchParams,
}: PageProps<"/register">) {
  const { next } = await searchParams;
  return (
    <AuthForm
      register

      next={typeof next === "string" ? next : undefined}
    />
  );
}
