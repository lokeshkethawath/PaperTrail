import Link from "next/link";

export default function NotFound() {
  return (
    <div className="public">
      <h1>Not found</h1>
      <p className="lead">There&apos;s nothing at this address.</p>
      <Link href="/" className="btn btn-primary">
        Back to orders
      </Link>
    </div>
  );
}
