import { useQuery } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { api } from "../../shared/api/client";
import { signOut } from "../../shared/api/session";
import { mockApi } from "../../test/render";
import { SignedIn } from "./SignedIn";

type Reply = { status?: number; body?: unknown };

function sessionFor(email: string): Reply {
  return {
    body: {
      access_token: `token-for-${email}`,
      refresh_token: "refresh",
      token_type: "bearer",
      expires_in: 3600,
      user: { id: email, email },
    },
  };
}

function Records() {
  const records = useQuery({ queryKey: ["records"], queryFn: () => api.get<string>("/records") });
  return <p>{records.data ?? "Loading records"}</p>;
}

/** Supabase accepts everyone, and the API replies with whatever `records` says, unless told otherwise. */
function start({
  token,
  records,
}: { token?: Reply; records?: (authorization: string | null) => Reply } = {}) {
  const fetched = mockApi((url, init) => {
    if (url.pathname === "/auth/v1/token") {
      return token ?? sessionFor((JSON.parse(String(init.body)) as { email: string }).email);
    }
    if (url.pathname === "/api/records") {
      return records?.(new Headers(init.headers).get("Authorization")) ?? { body: "Northwind" };
    }
    return { status: 204 };
  });
  render(
    <SignedIn>
      <Records />
    </SignedIn>,
  );
  return fetched;
}

async function signInAs(email: string) {
  const user = userEvent.setup({ delay: null });
  await user.type(await screen.findByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), "secret");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

const heading = { name: "Sign in to see your pipeline." };

afterEach(() => act(() => signOut()));

describe("SignedIn", () => {
  it("shows only the sign-in screen when signed out", async () => {
    start();
    expect(await screen.findByRole("heading", heading)).toBeInTheDocument();
    expect(screen.queryByText("Loading records")).not.toBeInTheDocument();
  });

  it("shows the app after signing in, and sends the token with each request", async () => {
    start({ records: (authorization) => ({ body: `asked with ${authorization}` }) });
    await signInAs("jane@example.com");
    expect(await screen.findByText("asked with Bearer token-for-jane@example.com")).toBeInTheDocument();
  });

  it("goes back to the sign-in screen and says why when the server ends the session", async () => {
    start({ records: () => ({ status: 401, body: { detail: "Sign in to continue." } }) });
    await signInAs("jane@example.com");
    expect(await screen.findByText(/You've been signed out. Sign in again/)).toBeInTheDocument();
  });

  it("drops one person's records before the next person signs in", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const fetched = start();
    await signInAs("jane@example.com");
    expect(await screen.findByText("Northwind")).toBeInTheDocument();
    await act(() => signOut());
    expect(screen.getByRole("heading", heading)).toBeInTheDocument();
    expect(screen.queryByText(/You've been signed out/)).not.toBeInTheDocument();

    const reply = fetched.getMockImplementation()!;
    fetched.mockImplementation(async (input, init) => {
      if (String(input).includes("/api/records")) await held;
      return reply(input, init);
    });
    await signInAs("sam@example.com");
    expect(await screen.findByText("Loading records")).toBeInTheDocument();
    release();
    expect(await screen.findByText("Northwind")).toBeInTheDocument();
  });

  it.each([
    ["wrong details", { status: 400, body: { error_code: "invalid_credentials", msg: "x" } }, /don't match/],
    [
      "too many tries",
      { status: 429, body: { error_code: "over_request_rate_limit", msg: "x" } },
      /Too many/,
    ],
    [
      "a key Supabase refuses",
      { status: 401, body: { message: "Invalid API key" } },
      /check its Supabase key/,
    ],
    ["a service that's down", { status: 503, body: { msg: "x" } }, /Couldn't reach the sign-in service/],
  ])("explains %s and keeps the email", async (_name, token, message) => {
    start({ token });
    await signInAs("jane@example.com");
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByLabelText("Email")).toHaveValue("jane@example.com");
  });

  it("asks for both fields before trying", async () => {
    const fetched = start();
    await userEvent.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
    expect(fetched).not.toHaveBeenCalled();
  });
});
