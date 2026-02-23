import { cookies } from "next/headers"

import {
  SidebarProvider,
  SidebarTrigger,
  SidebarInset,
} from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"

export default async function Layout({
  children,
}: {
  children: React.ReactNode
}) {
  const cookieStore = await cookies()
  const defaultOpen = cookieStore.get("sidebar_state")?.value === "true"

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar />

      {/* SidebarInset is the main content area next to the sidebar */}
      <SidebarInset>
        {/* Fixed header with trigger */}
        <header className="flex h-14 shrink-0 items-center border-b px-4">
          <SidebarTrigger className="-ml-1" />
          {/* You can put breadcrumb / title here too */}
        </header>

        {/* Only this part scrolls */}
        <main className="flex-1 w-full overflow-y-auto">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
