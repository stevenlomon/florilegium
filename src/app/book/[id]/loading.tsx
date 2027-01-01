import ArchiveLeafLoader from '@/components/loading/ArchiveLeafLoader';

export default function Loading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-4">
      <ArchiveLeafLoader variant="book" />
    </div>
  );
}
