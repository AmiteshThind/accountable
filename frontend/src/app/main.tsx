import "../shared/styles/fonts";
import "../shared/styles/global.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { SignedIn } from "../features/auth/SignedIn";
import { routes } from "./routes";

const root = document.getElementById("root");
if (!root) throw new Error("The page has no #root element.");

const router = createBrowserRouter(routes);

createRoot(root).render(
  <StrictMode>
    <SignedIn>
      <RouterProvider router={router} />
    </SignedIn>
  </StrictMode>,
);
