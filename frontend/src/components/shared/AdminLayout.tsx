import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';

export default function AdminLayout() {
  const { admin, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="w-64 bg-neutral-800 text-white flex flex-col">
        <div className="p-4 border-b border-neutral-700">
          <Link to="/admin" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">CC</span>
            </div>
            <span className="font-semibold">Admin Panel</span>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <Link
            to="/admin"
            className="block px-3 py-2 rounded-lg hover:bg-neutral-700 transition-colors"
          >
            Dashboard
          </Link>
          <Link
            to="/admin/claims/new"
            className="block px-3 py-2 rounded-lg hover:bg-neutral-700 transition-colors"
          >
            Add Claim
          </Link>
          <Link
            to="/admin/corrections/new"
            className="block px-3 py-2 rounded-lg hover:bg-neutral-700 transition-colors"
          >
            Add Correction
          </Link>
          <Link
            to="/admin/events"
            className="block px-3 py-2 rounded-lg hover:bg-neutral-700 transition-colors"
          >
            Event Log
          </Link>

          <hr className="border-neutral-700 my-4" />

          <Link
            to="/"
            className="block px-3 py-2 rounded-lg hover:bg-neutral-700 transition-colors text-neutral-400"
          >
            View Public Site
          </Link>
        </nav>

        <div className="p-4 border-t border-neutral-700">
          <div className="text-sm text-neutral-400 mb-2">
            Logged in as: {admin?.displayName}
          </div>
          <button
            onClick={handleLogout}
            className="w-full px-3 py-2 bg-neutral-700 rounded-lg hover:bg-neutral-600 transition-colors text-sm"
          >
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 bg-neutral-100">
        <div className="p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
