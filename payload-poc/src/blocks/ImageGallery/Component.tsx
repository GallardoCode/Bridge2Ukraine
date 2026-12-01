import type { ImageGalleryBlock } from '@/payload-types'
import { toImages } from '@/lib/media'

export const ImageGallery = ({ block }: { block: ImageGalleryBlock }) => (
  <div className="volunteer-gallery">
    {toImages(block.images).map((img) => (
      <div className="volunteer-card" key={img.src}>
        <img src={img.src} alt={img.alt} />
      </div>
    ))}
  </div>
)
