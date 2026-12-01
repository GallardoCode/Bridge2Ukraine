import type { HeroBlock } from '@/payload-types'
import { toImage } from '@/lib/media'
import { Button } from '@/components/Button'

export const Hero = ({ block, isFirst }: { block: HeroBlock; isFirst: boolean }) => {
  const image = toImage(block.image)
  return (
    <header className="hero">
      {image && (
        <img
          src={image.src}
          alt={image.alt}
          className="hero-bg"
          {...(isFirst ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
        />
      )}
      <div className="hero-overlay-card">
        <h1>{block.heading}</h1>
        {block.text && <p>{block.text}</p>}
        <Button {...block.cta} />
      </div>
    </header>
  )
}
