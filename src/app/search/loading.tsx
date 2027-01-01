import ArchiveLeafLoader from '@/components/loading/ArchiveLeafLoader';

export default function SearchLoading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-4">
      <ArchiveLeafLoader />
    </div>
  );
}
