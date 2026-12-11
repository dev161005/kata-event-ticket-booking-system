import { Outlet } from "react-router-dom";
import Header from "../components/Header.jsx";

export default function MainLayout() {
  return (
    <div className="min-h-screen">
      <Header />
      <main>
        <Outlet />
      </main>
    </div>
  );
}
