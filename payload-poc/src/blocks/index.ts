import type { Block } from 'payload'
import { HeroBlock } from './Hero/config'
import { MissionBlock } from './Mission/config'
import { FeatureCardsBlock } from './FeatureCards/config'
import { StoriesMosaicBlock } from './StoriesMosaic/config'
import { WorkGalleryBlock } from './WorkGallery/config'
import { StatsBlock } from './Stats/config'
import { PartnerLogosBlock } from './PartnerLogos/config'
import { ActionCentreBlock } from './ActionCentre/config'
import { ImageContentBlock } from './ImageContent/config'
import { ButtonRowBlock } from './ButtonRow/config'
import { CentredIntroBlock } from './CentredIntro/config'
import { ImageGalleryBlock } from './ImageGallery/config'

/** Every block editors can add to a page's Layout, in the order the block picker shows them. */
export const pageBlocks: Block[] = [
  HeroBlock,
  MissionBlock,
  FeatureCardsBlock,
  StoriesMosaicBlock,
  WorkGalleryBlock,
  StatsBlock,
  PartnerLogosBlock,
  ActionCentreBlock,
  ImageContentBlock,
  ButtonRowBlock,
  CentredIntroBlock,
  ImageGalleryBlock,
]
