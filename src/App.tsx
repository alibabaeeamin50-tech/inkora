import { AppShell } from "./components/layout/AppShell";
import { InstallAppButton } from "./components/pwa/InstallAppButton";
import { AuthProvider } from "./features/auth/context/AuthProvider";

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
      <InstallAppButton />
    </AuthProvider>
  );
}
