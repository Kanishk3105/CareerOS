import { ReactElement } from "react";
import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { ToastProvider } from "../components/feedback/Toasts";
import { AuthProvider } from "../features/auth/AuthProvider";

/** Renders `element` at `path` inside the real providers with an in-memory router. */
interface RenderRouteOptions {
  path?: string;
  url?: string;
  extraRoutes?: Array<{ path: string; element: ReactElement }>;
}

export function renderRoute(element: ReactElement, options: RenderRouteOptions = {}) {
  const path = options.path ?? "/";
  const url = options.url ?? path;
  const extraRoutes = options.extraRoutes ?? [];
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const router = createMemoryRouter([{ path, element }, ...extraRoutes], { initialEntries: [url] });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
  return { ...utils, router, queryClient };
}

export function json(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
