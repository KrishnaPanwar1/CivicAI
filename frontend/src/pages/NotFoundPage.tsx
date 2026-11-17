import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy flex items-center justify-center p-4">
      <div className="text-center">
        <h1 className="font-heading text-8xl font-bold text-saffron">404</h1>
        <p className="mt-4 text-xl text-navy dark:text-gray-200 font-medium">
          Page not found
        </p>
        <p className="mt-2 text-navy-300 dark:text-gray-400">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-semibold transition"
        >
          <Home className="w-4 h-4" />
          Back to Home
        </Link>
      </div>
    </div>
  );
}
