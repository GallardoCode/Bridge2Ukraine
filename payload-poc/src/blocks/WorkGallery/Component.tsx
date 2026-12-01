import { RichText } from '@payloadcms/richtext-lexical/react'
import type { WorkGalleryBlock } from '@/payload-types'
import { toImages } from '@/lib/media'

export const WorkGallery = ({ block }: { block: WorkGalleryBlock }) => (
  <section className="our-work-section">
    <div className="section-container split-layout vertical-centre">
      <div className="split-text">
        {block.eyebrow && <span className="subtitle">{block.eyebrow}</span>}
        <h2>{block.heading}</h2>
        {block.body && <RichText data={block.body} disableContainer />}
      </div>
      <div className="photo-grid">
        {toImages(block.images).map((img) => (
          <img key={img.src} src={img.src} alt={img.alt} loading="lazy" />
        ))}
      </div>
    </div>
  </section>
)
