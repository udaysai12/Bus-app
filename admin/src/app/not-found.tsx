import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-4">
      <div className="w-full max-w-[400px] rounded-2xl border border-[#E1E4E7] bg-white p-7 text-center">
        <h2 className="mt-0 font-display text-xl font-bold text-[#24272B]">
          Page not found
        </h2>
        <p className="mb-5 text-sm text-[#737980]">
          The page you requested does not exist in the LSD Travels Admin console.
        </p>
        <Link
          href="/login"
          className="inline-block rounded-xl bg-[#C62835] px-5 py-2.5 text-sm font-semibold text-white no-underline hover:bg-[#AE1F2B]"
        >
          Go to Sign In
        </Link>
      </div>
    </div>
  );
}
