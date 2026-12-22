'use client'

export function VideoTriggerClient({ index = 0, slug }: { index?: number; slug?: string }) {
  const handleClick = () => {
    const event = new CustomEvent('open-video-lightbox', { detail: { index, slug } });
    window.dispatchEvent(event);
  }

  return (
    <button
      type="button"
      className="absolute inset-0 z-10 cursor-pointer" 
      onClick={handleClick}
      aria-label="Play video"
    />
  )
}
