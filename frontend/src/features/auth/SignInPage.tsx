import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { signIn, type SignInProblem } from "../../shared/api/session";
import { Button } from "../../shared/ui/Button";
import { FormError, TextField } from "../../shared/ui/Field";
import styles from "./SignInPage.module.css";

const schema = z.object({
  email: z.string().trim().min(1, "Email is required."),
  password: z.string().min(1, "Password is required."),
});

const PROBLEMS: Record<SignInProblem, string> = {
  wrongDetails: "That email and password don't match. Check them and try again.",
  tooManyTries: "Too many tries. Wait a few minutes and try again.",
  notSetUp:
    "Accountable isn't set up correctly, so nobody can sign in. Tell the person who runs it to check its Supabase key.",
  noConnection: "Couldn't reach the sign-in service. Check your internet connection and try again.",
};

export function SignInPage({ ended }: { ended: boolean }) {
  const { register, handleSubmit, setError, setFocus, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting } = formState;
  useEffect(() => setFocus("email"), [setFocus]);

  const submit = handleSubmit(async ({ email, password }) => {
    const problem = await signIn(email, password);
    if (problem) setError("root", { message: PROBLEMS[problem] });
  });

  return (
    <main className={styles.page}>
      <form className={`panel ${styles.panel}`} onSubmit={submit} noValidate>
        <p className={styles.brand}>
          <span className={styles.mark} aria-hidden="true" />
          Accountable
        </p>
        <h1 className={styles.line}>Sign in to see your pipeline.</h1>
        {ended && (
          <p className={styles.ended} role="status">
            You&apos;ve been signed out. Sign in again to continue.
          </p>
        )}
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          error={errors.email?.message}
          {...register("email")}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <FormError message={errors.root?.message ?? null} />
        <Button type="submit" variant="primary" loading={isSubmitting}>
          Sign in
        </Button>
        <p className={styles.help}>Need an account? Ask the person who runs Accountable for your team.</p>
      </form>
    </main>
  );
}
