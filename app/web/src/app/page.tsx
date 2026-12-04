import { cookies } from "next/headers";
import LoginView from "@/components/LoginView";
import StreamingHome from "@/components/StreamingHome";
import { getInitialHomeData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const sessionEmail = cookieStore.get("meliodas_session")?.value;

  if (!sessionEmail) {
    return <LoginView />;
  }

  const initialData = await getInitialHomeData();
  return <StreamingHome initialData={initialData} userEmail={sessionEmail} />;
}
