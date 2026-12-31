import { createBrowserRouter, Link, Outlet, RouterProvider } from "react-router-dom";
import { personCPages } from "../features/literal-build/pages";

const pages = [
  ["/", "Home"], ["/analysis", "Analysis"], ["/build", "Build"], ["/expectations", "Expectations"],
  ["/checkin", "Check-in"], ["/disputes", "Disputes"], ["/brief", "Brief"], ["/scope", "Scope"],
];

function Layout() {
  return (
    <>
      <nav style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: 16 }}>
        {pages.map(([path, name]) => <Link key={path} to={path}>{name}</Link>)}
      </nav>
      <Outlet />
    </>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: pages.map(([path, name]) => ({
      path,
      element: personCPages[path] ?? <main style={{ padding: 16 }}><h1>{name}</h1><p>Coming soon.</p></main>,
    })),
  },
]);

export default function AppRouter() {
  return <RouterProvider router={router} />;
}
