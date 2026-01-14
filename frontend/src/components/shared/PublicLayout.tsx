import { Outlet, Link } from 'react-router-dom';

export default function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-neutral-200">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">CC</span>
            </div>
            <span className="font-semibold text-lg text-neutral-900">ClaimChain</span>
          </Link>

          <nav className="flex items-center gap-6">
            <Link
              to="/"
              className="text-neutral-600 hover:text-neutral-900 transition-colors"
            >
              Claims
            </Link>
            <Link
              to="/sources"
              className="text-neutral-600 hover:text-neutral-900 transition-colors"
            >
              Sources
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-neutral-200 py-6">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-neutral-500">
            <p>
              ClaimChain is a public, read-only archive. We record claims and corrections.
              We do not judge truth.
            </p>
            <p>All timestamps are UTC.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
