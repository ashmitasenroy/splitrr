import { SignIn, SignUp } from "@clerk/nextjs";

export default async function Page({ params }) {
  const { auth } = await params;

  if (auth?.[0] === "sign-up") {
    return (
      <SignUp
        routing="path"
        path="/sign-up"
      />
    );
  }

  return (
    <SignIn
      routing="path"
      path="/sign-in"
    />
  );
}
