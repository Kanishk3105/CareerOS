import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router";
import { ApiError } from "../services/api/errors";
import { AuthProvider } from "../features/auth/AuthProvider";
import { ToastProvider } from "../components/feedback/Toasts";
import { createRouter } from "./routes";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 20_000,
        refetchOnWindowFocus: true,
        // Retry only transient failures; a 4xx won't fix itself.
        retry: (count, error) => count < 2 && error instanceof ApiError && (error.kind === "network" || error.kind === "timeout" || error.kind === "server"),
      },
    },
  });
}

export function App() {
  const [queryClient] = useState(makeQueryClient);
  const [router] = useState(createRouter);
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
