import { SignedInRoute } from "@/pages/PrivateRoutes";

export default function DashboardLayout({ children }) {
  return <SignedInRoute>{children}</SignedInRoute>;
}
