import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1>Not found</h1>
      <p>
        There is no order with that reference. <Link href="/">Back to all orders</Link>
      </p>
    </>
  );
}
