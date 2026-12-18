import { igdbCoverUrl } from "@/components/api-client";

interface GameCoverProps {
  coverImageId: string | null;
  gameName: string;
  width: number;
  height: number;
  className?: string;
}

export function GameCover({
  coverImageId,
  gameName,
  width,
  height,
  className = "",
}: GameCoverProps) {
  const url = igdbCoverUrl(coverImageId);

  if (!url) {
    return (
      <div
        style={{ width, height }}
        aria-label={`${gameName} cover unavailable`}
        className={`flex shrink-0 items-center justify-center rounded-[4px] border border-hairline bg-surface text-xs text-ink-muted ${className}`}
      >
        <span aria-hidden="true" className="font-serif text-base text-ink-muted">
          {gameName.slice(0, 1).toUpperCase()}
        </span>
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={`${gameName} cover art`}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      className={`shrink-0 rounded-[4px] border border-hairline bg-surface object-cover ${className}`}
    />
  );
}
