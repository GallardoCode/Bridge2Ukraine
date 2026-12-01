import { RichText } from '@payloadcms/richtext-lexical/react'
import type { ImageContentBlock } from '@/payload-types'
import { toImage } from '@/lib/media'
import { Details } from '@/components/Details'

export const ImageContent = ({ block }: { block: ImageContentBlock }) => {
  const image = toImage(block.image)
  return (
    <div className={`split-layout${block.centred === false ? '' : ' vertical-center'}`}>
      <div className="donation-hero-image">{image && <img src={image.src} alt={image.alt} />}</div>
      <div className={block.boxed ? 'split-text donation-box' : 'donation-text-content'}>
        {block.eyebrow && <span className="subtitle">{block.eyebrow}</span>}
        <h2 className={block.boxed ? undefined : 'donation-heading'}>{block.heading}</h2>
        {block.intro && (
          <div className="rich-body">
            <RichText data={block.intro} disableContainer />
          </div>
        )}
        {block.detailsStyle === 'plain' ? (
          <div className="contact-block">
            {block.detailsIntro && <p>{block.detailsIntro}</p>}
            <Details lines={block.details} />
          </div>
        ) : (
          <>
            {block.detailsIntro && <p>{block.detailsIntro}</p>}
            <Details lines={block.details} className="bank-details-subcard" />
          </>
        )}
        {block.body && (
          <div className="rich-body">
            <RichText data={block.body} disableContainer />
          </div>
        )}
      </div>
    </div>
  )
}
