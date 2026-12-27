export default function Loading() {
  return (
    <div role="status" className="px-4 pt-4 md:px-8">
      <span className="sr-only">Loading</span>
      <div className="h-12 w-56 rounded-md bg-surface" />
      <div className="mt-12 grid grid-cols-2 gap-5 sm:grid-cols-[repeat(auto-fill,minmax(158px,1fr))]">
        {Array.from({ length: 12 }, (_, index) => (
          <div key={index} className="aspect-[2/3] rounded-poster bg-surface" />
        ))}
      </div>
    </div>
  );
}
