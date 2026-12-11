import { Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import Header from "../components/Header.jsx";
import Footer from "../components/Footer.jsx";

export default function MainLayout() {
  const { error, retrySessionCheck } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      {error && (
        <div className="mx-auto mt-4 flex w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-10" role="alert">
          <p className="text-sm text-rose-700">{error}</p>
          <button className="shrink-0 text-sm font-semibold text-brand-700 underline" onClick={retrySessionCheck} type="button">Retry</button>
        </div>
      )}
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
